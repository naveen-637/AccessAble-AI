import asyncio
import json
import logging
import secrets
import time
from collections import Counter
from typing import Literal
from uuid import UUID

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from PIL import Image
from pydantic import BaseModel, Field, ValidationError

from .config import settings
from .documents import chunks, extract, ocr, open_image, fit_image, read_upload, readability, text_sections
from .services import Database, ModelProvider, embed, model_provider
from .translation import TAMIL_GUIDANCE, translate_tamil
from .voice import tamil_wave

config = settings()
app = FastAPI(title="AccessAble AI", version="1.3.0")
app.add_middleware(
    CORSMiddleware, allow_origins=[config.frontend_origin],
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
log = logging.getLogger("accessable")
metrics = Counter()
limits: dict[str, tuple[int, int]] = {}
slots = asyncio.Semaphore(1)
ai_slots = asyncio.Semaphore(3)
ai_limits: dict[str, tuple[int, int]] = {}
Language = Literal["en", "ta"]
LANGUAGES = {"en": "English", "ta": "Tamil"}
MISSING = {"en": "The information could not be found in the document.",
           "ta": "இந்தத் தகவல் ஆவணத்தில் கிடைக்கவில்லை."}


@app.middleware("http")
async def request_limits(request: Request, call_next):
    if request.method in {"POST", "PUT", "PATCH"}:
        maximum = config.max_upload_bytes + 65536 if request.url.path in {"/documents", "/screen"} else 65536
        length = request.headers.get("content-length")
        if length is None or not length.isdecimal() or len(length) > 10:
            return JSONResponse({"detail": "Content-Length is required."}, 411)
        if int(length) > maximum:
            return JSONResponse({"detail": "Request exceeds the size limit."}, 413)
    response = await call_next(request)
    metrics[f"http_{response.status_code // 100}xx"] += 1
    if response.status_code >= 500:
        log.warning("Request returned HTTP %s", response.status_code)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.exception_handler(Exception)
async def unexpected(request: Request, exc: Exception):
    metrics["unhandled_errors"] += 1
    log.error("Unhandled application error (%s)", type(exc).__name__)
    return JSONResponse({"detail": "An unexpected error occurred."}, 500)


async def identity(authorization: str = Header(default="")):
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token or len(token) > 8192:
        raise HTTPException(401, "Sign in to continue.")
    db = Database(token)
    user = await db.request("GET", "/auth/v1/user", auth=True)
    try:
        owner = str(UUID(user["id"]))
    except (KeyError, ValueError, TypeError) as exc:
        raise HTTPException(401, "Sign in to continue.") from exc
    minute = int(time.monotonic() // 60)
    previous, count = limits.get(owner, (minute, 0))
    if len(limits) >= 4096:
        for key, (stamp, _) in list(limits.items()):
            if stamp < minute:
                del limits[key]
        if len(limits) >= 4096 and owner not in limits:
            raise HTTPException(429, "Too many active requests.")
    count = count if previous == minute else 0
    if count >= 45:
        raise HTTPException(429, "Try again in a minute.")
    limits[owner] = (minute, count + 1)
    return db, owner


@app.exception_handler(RequestValidationError)
async def invalid_request(request: Request, exc: RequestValidationError):
    fields = sorted({str(error["loc"][-1]) for error in exc.errors() if error["loc"]})
    suffix = " Check: " + ", ".join(fields[:8]) + "." if fields else ""
    return JSONResponse({"detail": "Invalid request." + suffix}, status_code=422)


async def ai_session(session=Depends(identity)):
    _, owner = session
    minute = int(time.monotonic() // 60)
    for key, (stamp, _) in tuple(ai_limits.items()):
        if stamp < minute:
            del ai_limits[key]
    count = ai_limits.get(owner, (minute, 0))[1]
    if count >= 8 or ai_slots.locked():
        raise HTTPException(429, "AI service is busy. Try again in a minute.", headers={"Retry-After": "60"})
    ai_limits[owner] = (minute, count + 1)
    async with ai_slots:
        yield session


class Preferences(BaseModel):
    language: Language = "en"
    theme: Literal["light", "dark", "contrast"] = "light"
    font: int = Field(16, ge=16, le=24)
    speed: float = Field(1, ge=0.5, le=2)
    reduced_motion: bool = False


class Profile(BaseModel):
    name: str = Field("", max_length=100)
    preferences: Preferences = Field(default_factory=Preferences)


class Rename(BaseModel):
    name: str = Field(min_length=1, max_length=160, pattern=r".*\S.*")


class Action(BaseModel):
    mode: Literal["simplify", "summarize", "translate", "chat", "form", "accessibility"]
    language: Language = "en"
    level: Literal["very simple", "beginner", "normal", "detailed"] = "beginner"
    selection: str = Field("", max_length=6000)
    question: str = Field("", max_length=2000)


class GroundedAnswer(BaseModel):
    answer: str = Field(max_length=12000)
    citations: list[int] = Field(max_length=8)


async def owned(db, owner: str, doc: UUID):
    filters = {"id": f"eq.{doc}", "owner": f"eq.{owner}"}
    rows = await db.rest("GET", "documents", params=filters)
    if not rows:
        raise HTTPException(404, "Document not found.")
    return rows[0], filters


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/ready")
async def ready():
    db = Database("")
    db.headers = {"apikey": config.supabase_key}
    await db.request("GET", "/auth/v1/health")
    await db.rest("GET", "")
    return {"status": "ready"}


@app.get("/metrics")
async def monitoring(authorization: str = Header(default="")):
    if not config.monitor_token or not secrets.compare_digest(
        authorization.encode(), f"Bearer {config.monitor_token}".encode()
    ):
        raise HTTPException(404, "Not found.")
    return dict(metrics)


@app.get("/profile")
async def profile(session=Depends(identity)):
    db, owner = session
    rows = await db.rest("GET", "profiles", params={"owner": f"eq.{owner}"})
    return Profile.model_validate(rows[0]) if rows else Profile()


@app.put("/profile")
async def save_profile(body: Profile, session=Depends(identity)):
    db, owner = session
    await db.rest("POST", "profiles", payload={"owner": owner, **body.model_dump()},
                  prefer="resolution=merge-duplicates")
    return body


@app.get("/documents")
async def documents(session=Depends(identity)):
    db, owner = session
    return await db.rest("GET", "documents", params={
        "owner": f"eq.{owner}", "order": "created_at.desc", "limit": "100",
    })


@app.post("/documents", status_code=201)
async def upload(file: UploadFile = File(), session=Depends(identity)):
    db, _ = session
    name, data = await read_upload(file, config.max_upload_bytes)
    if slots.locked():
        raise HTTPException(429, "Document processing is busy. Try again shortly.")
    async with slots:
        kind, pages = await run_in_threadpool(extract, name, data)
        parts = chunks(pages)
        if len(parts) > config.embedding_max_chunks:
            raise HTTPException(422, "This document exceeds the indexing limit. Upload a shorter document.")
        vectors = await embed([part["text"] for part in parts])
        doc = await db.rest("POST", "rpc/ingest_document", payload={
            "p_name": name, "p_kind": kind, "p_pages": pages,
            "p_chunks": [part | {"embedding": vector} for part, vector in zip(parts, vectors, strict=True)],
        })
    metrics["documents_processed"] += 1
    return {"id": doc, "status": "ready"}


@app.get("/documents/{doc}")
async def document(doc: UUID, session=Depends(identity)):
    db, owner = session
    item, _ = await owned(db, owner, doc)
    pages, history = await asyncio.gather(
        db.rest("GET", "document_pages", params={"document_id": f"eq.{doc}", "order": "page"}),
        db.rest("GET", "activity_logs", params={"document_id": f"eq.{doc}", "order": "created_at.desc", "limit": "50"}),
    )
    return item | {"pages": pages, "history": history, "status": "ready", "permission": "private"}


@app.patch("/documents/{doc}")
async def rename(doc: UUID, body: Rename, session=Depends(identity)):
    db, owner = session
    _, filters = await owned(db, owner, doc)
    await db.rest("PATCH", "documents", params=filters, payload={"name": body.name.strip()})
    return {"name": body.name.strip()}


@app.delete("/documents/{doc}", status_code=204)
async def delete(doc: UUID, session=Depends(identity)):
    db, owner = session
    _, filters = await owned(db, owner, doc)
    await db.rest("DELETE", "documents", params=filters)


async def answer_chat(db, doc, body, provider):
    if not body.question.strip():
        raise HTTPException(422, "Enter a question.")
    vector, = await embed([body.question])
    found = await db.rest("POST", "rpc/match_document", payload={
        "p_document": str(doc), "p_embedding": vector,
    })
    evidence = [{"id": row["id"], "page": row["page"], "text": row["text"]}
                for row in found if row["similarity"] >= config.similarity_floor]
    missing = {"text": MISSING[body.language], "sources": []}
    if not evidence:
        return missing
    guidance = TAMIL_GUIDANCE if body.language == "ta" else ""
    raw = await provider.generate(
        f"Answer in {LANGUAGES[body.language]} using only supplied excerpts. Return raw JSON "
        'with "answer" (string) and "citations" (array of excerpt IDs). '
        f"If the answer is unsupported, return an empty citations array. Never cite unrelated excerpts. {guidance}",
        {"question": body.question, "excerpts": evidence},
    )
    try:
        if raw.startswith("```") and raw.endswith("```") and "\n" in raw:
            raw = raw.split("\n", 1)[1][:-3].strip()
        result = GroundedAnswer.model_validate_json(raw)
    except ValidationError as exc:
        raise HTTPException(502, "The AI provider returned an invalid grounded answer.") from exc
    sources = [item for item in evidence if item["id"] in result.citations]
    if not sources or not result.answer.strip() or set(result.citations) != {i["id"] for i in sources}:
        return missing
    return {"text": result.answer, "sources": sources}


INSTRUCTIONS = {
    "simplify": "Preserve names, numbers, dates, facts and meaning. Explain vocabulary. Use the requested difficulty. Separate source facts, AI explanation and uncertainties.",
    "summarize": "Summarize the source in concise bullets. Preserve dates, deadlines, eligibility, and key actions where present. Identify missing or ambiguous information without inventing details.",
    "translate": "Translate faithfully, preserving numbers, names and layout where possible. Return only the translation. Never describe it as certified.",
    "form": "List visible fields, explain each field and source-stated instructions, and give filling steps. Label uncertain fields and distinguish possibly required information from explicit requirements. Never invent official rules or promise approval.",
    "accessibility": "Flag difficult terms, unexplained abbreviations, complex sentences, ambiguous instructions and potential reading barriers. Suggest revisions. Treat this as experimental, never as a certified WCAG audit.",
}


@app.post("/documents/{doc}/actions")
async def action(doc: UUID, body: Action, session=Depends(ai_session),
                 provider: ModelProvider = Depends(model_provider)):
    db, owner = session
    await owned(db, owner, doc)
    if body.mode == "chat":
        result = await answer_chat(db, doc, body, provider)
    else:
        pages = await db.rest("GET", "document_pages", params={"document_id": f"eq.{doc}", "order": "page"})
        original = "\n\n".join(page["text"] for page in pages)
        source = body.selection.strip() or original
        if body.selection.strip() and (body.mode not in {"translate", "simplify"} or source not in original):
            raise HTTPException(422, "Select an excerpt from this document.")
        language = LANGUAGES[body.language]
        instruction = f"Write in {language}. {INSTRUCTIONS[body.mode]}"
        if body.mode in {"translate", "simplify"}:
            # Keep every section within the model's output budget and retain source order.
            if len(source) > 40_000:
                raise HTTPException(422, "Select a shorter excerpt. This operation handles up to 40,000 characters.")
            outputs = []
            try:
                async with asyncio.timeout(105):
                    for section in text_sections(source):
                        if body.mode == "translate" and body.language == "ta":
                            outputs.append(await translate_tamil(provider, instruction, section))
                        else:
                            guidance = TAMIL_GUIDANCE if body.language == "ta" else ""
                            outputs.append(await provider.generate(
                                f"{instruction} {guidance}", {"source": section, "difficulty": body.level}
                            ))
            except TimeoutError as exc:
                raise HTTPException(504, "This document action took too long. Select a shorter excerpt.") from exc
            result = {"text": "\n\n".join(outputs)}
            if body.mode == "translate":
                result["source"] = source
        else:
            if len(source) > 40_000:
                raise HTTPException(422, "This analysis handles documents up to 40,000 characters.")
            result = {"text": await provider.generate(instruction, {"source": source})}
            if body.mode == "accessibility":
                result["report"] = readability(source)
    if body.mode == "chat":
        result["question"] = body.question
    result["language"] = body.language
    await db.rest("POST", "activity_logs", payload={
        "document_id": str(doc), "action": body.mode, "result": result,
    })
    metrics[f"action_{body.mode}"] += 1
    return result


@app.post("/screen")
async def screen(file: UploadFile = File(), language: Language = Form("en"),
                 session=Depends(ai_session), provider: ModelProvider = Depends(model_provider)):
    _, data = await read_upload(file, config.max_upload_bytes)
    def prepare():
        return fit_image(open_image(data))
    try:
        if slots.locked():
            raise HTTPException(429, "Image processing is busy. Try again shortly.")
        async with slots:
            image = await run_in_threadpool(prepare)
    except (OSError, ValueError, Image.DecompressionBombError, SyntaxError) as exc:
        raise HTTPException(422, "Upload a readable PNG or JPEG screenshot.") from exc
    try:
        result = await provider.generate(
            f"Respond in {LANGUAGES[language]}. Describe visible text, buttons, layout and confusing instructions. "
            "Suggest a reasonable next user action based on visible evidence and say when evidence is insufficient. "
            "Do not infer hidden interface state or transcribe secrets.",
            {"task": "Explain the attached screenshot"}, image,
        )
    except HTTPException as exc:
        if exc.status_code not in {429, 502, 503, 504} or slots.locked():
            raise
        try:
            async with slots:
                detected = (await run_in_threadpool(ocr, image)).strip()
        except HTTPException:
            raise exc from None
        if not detected:
            raise
        return {
            "text": detected[:16000],
            "language": "ta" if any("\u0b80" <= char <= "\u0bff" for char in detected) else "en",
            "notice": f"{exc.detail} Showing detected text only. Screenshot explanation was unavailable.",
        }
    return {"text": result, "language": language}


@app.get("/activity")
async def activity(session=Depends(identity)):
    db, _ = session
    return await db.rest("GET", "activity_logs", params={
        "select": "id,action,created_at", "order": "created_at.desc", "limit": "8",
    })


class TamilSpeech(BaseModel):
    text: str = Field(min_length=1, max_length=600, pattern=r"\S")
    speed: float = Field(1, ge=0.5, le=2)


@app.post("/speech/tamil", response_class=Response)
async def tamil_speech(body: TamilSpeech, session=Depends(identity)):
    audio = await run_in_threadpool(tamil_wave, body.text, body.speed)
    return Response(audio, media_type="audio/wav")
