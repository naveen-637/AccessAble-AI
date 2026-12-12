import io
import json
import os
import shutil
import subprocess

import fitz
import httpx
import pytest
from docx import Document
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont

from app import main, services
from app.documents import chunks, extract

USER = "11111111-1111-4111-8111-111111111111"
DOC = "22222222-2222-4222-8222-222222222222"
HEADERS = {"Authorization": "Bearer owner-token"}


class FakeDatabase:
    def __init__(self, token):
        self.token = token

    async def request(self, *_args, **_kwargs):
        if self.token == "outage":
            from fastapi import HTTPException
            raise HTTPException(503, "Unavailable")
        return {"id": USER if self.token == "owner-token" else "33333333-3333-4333-8333-333333333333"}

    async def rest(self, method, resource, *, params=None, payload=None, prefer=None):
        if resource == "documents":
            if params["owner"] != f"eq.{USER}":
                return []
            return [{"id": DOC, "name": "guide.pdf", "kind": "pdf"}]
        if resource == "document_pages":
            return [{"page": 1, "text": "The application closes on 12 January."}]
        if resource == "rpc/ingest_document":
            assert payload["p_pages"][0]["page"] == 1
            assert len(json.loads(payload["p_chunks"][0]["embedding"])) == 384
            return DOC
        if resource == "rpc/match_document":
            assert payload["p_document"] == DOC
            return [{"id": 7, "page": 1, "text": "The application closes on 12 January.", "similarity": 0.9}]
        return []


class FakeModel:
    async def generate(self, instruction, data, image=None):
        if "excerpts" in data:
            return '{"answer":"12 January","citations":[7]}'
        if image:
            assert image.startswith(b"\x89PNG")
        return "Test provider output"


@pytest.fixture
def client(monkeypatch):
    async def embeddings(texts):
        return [json.dumps([0.1] * 384) for _ in texts]

    monkeypatch.setattr(main, "Database", FakeDatabase)
    monkeypatch.setattr(main, "embed", embeddings)
    main.limits.clear()
    main.ai_limits.clear()
    main.app.dependency_overrides[main.model_provider] = FakeModel
    with TestClient(main.app) as client:
        yield client
    main.app.dependency_overrides.clear()


def pdf_bytes(text):
    with fitz.open() as pdf:
        page = pdf.new_page()
        if text:
            page.insert_text((60, 100), text)
        return pdf.tobytes()


def test_health_and_unauthenticated(client):
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/documents").status_code == 401


@pytest.mark.parametrize("method,suffix", [("GET", ""), ("DELETE", ""), ("PATCH", ""), ("POST", "/actions")])
def test_document_isolation(client, method, suffix):
    body = {"name": "Other"} if method == "PATCH" else {"mode": "chat"} if method == "POST" else None
    response = client.request(method, f"/documents/{DOC}{suffix}", headers={"Authorization": "Bearer other"}, json=body)
    assert response.status_code == 404


def test_upload_and_delete(client):
    response = client.post("/documents", headers=HEADERS,
                           files={"file": ("guide.pdf", pdf_bytes("The application closes on 12 January."))})
    assert response.status_code == 201
    assert response.json()["id"] == DOC
    assert client.get(f"/documents/{DOC}", headers=HEADERS).json()["pages"][0]["page"] == 1
    assert client.delete(f"/documents/{DOC}", headers=HEADERS).status_code == 204


@pytest.mark.parametrize("data,name,status", [(b"", "empty.pdf", 422), (b"junk", "bad.pdf", 415),
                                               (b"no image", "bad.png", 422)])
def test_invalid_upload(client, data, name, status):
    assert client.post("/documents", headers=HEADERS, files={"file": (name, data)}).status_code == status


def test_large_upload(client):
    data = b"x" * (main.config.max_upload_bytes + 1)
    assert client.post("/documents", headers=HEADERS, files={"file": ("large.pdf", data)}).status_code == 413


def test_docx_and_chunk_metadata():
    doc = Document()
    doc.add_paragraph("Application information")
    doc.add_table(rows=1, cols=2).rows[0].cells[0].text = "Reference number"
    stream = io.BytesIO()
    doc.save(stream)
    kind, pages = extract("guide.docx", stream.getvalue())
    assert kind == "docx"
    assert "Reference number" in chunks(pages)[0]["text"]


def test_empty_document_text(client):
    doc = Document()
    stream = io.BytesIO()
    doc.save(stream)
    response = client.post("/documents", headers=HEADERS, files={"file": ("empty.docx", stream.getvalue())})
    assert response.status_code == 422


@pytest.mark.parametrize("mode", ["simplify", "summarize", "translate", "form", "accessibility"])
def test_document_actions(client, mode):
    response = client.post(f"/documents/{DOC}/actions", headers=HEADERS, json={"mode": mode})
    assert response.status_code == 200
    assert response.json()["text"] == "Test provider output"
    if mode == "translate":
        assert "12 January" in response.json()["source"]
    if mode == "accessibility":
        assert response.json()["report"]["words"] > 0


def test_rag_returns_database_citation(client):
    response = client.post(f"/documents/{DOC}/actions", headers=HEADERS,
                           json={"mode": "chat", "question": "When does the application close?"})
    assert response.json()["sources"][0]["page"] == 1


def test_rag_discards_invented_citation(client):
    class UnreliableModel:
        async def generate(self, instruction, data, image=None):
            return '{"answer":"Invented","citations":[99]}'
    main.app.dependency_overrides[main.model_provider] = UnreliableModel
    response = client.post(f"/documents/{DOC}/actions", headers=HEADERS, json={"mode": "chat", "question": "When?", "language": "en"})
    assert response.json() == {"text": main.MISSING["en"], "sources": [], "question": "When?", "language": "en"}


def test_database_outage(client):
    assert client.get("/documents", headers={"Authorization": "Bearer outage"}).status_code == 503


@pytest.mark.parametrize("key,status", [("", 503), ("test-key", 502)])
def test_provider_missing_or_unavailable(client, monkeypatch, key, status):
    main.app.dependency_overrides.clear()
    config = services.settings()
    monkeypatch.setattr(config, "ai_api_key", key)
    monkeypatch.setattr(config, "ai_model", "test-model")
    monkeypatch.setattr(config, "ai_base_url", "http://provider.example/v1")
    client_class = httpx.AsyncClient
    transport = httpx.MockTransport(lambda request: httpx.Response(500))
    monkeypatch.setattr(services.httpx, "AsyncClient", lambda **kwargs: client_class(transport=transport, **kwargs))
    response = client.post(f"/documents/{DOC}/actions", headers=HEADERS, json={"mode": "simplify"})
    assert response.status_code == status


def screenshot():
    image = Image.new("RGB", (1000, 260), "white")
    font = ImageFont.truetype("DejaVuSans.ttf", 52)
    ImageDraw.Draw(image).text((45, 75), "APPLICATION DEADLINE", fill="black", font=font)
    stream = io.BytesIO()
    image.save(stream, "PNG")
    return stream.getvalue()


def test_screenshot(client):
    reply = client.post("/screen", headers=HEADERS, files={"file": ("screen.png", screenshot())})
    assert reply.json()["text"] == "Test provider output"


@pytest.mark.parametrize("kind", ["png", "pdf"])
def test_actual_ocr(kind):
    if not shutil.which("tesseract"):
        pytest.skip("Tesseract is unavailable")
    listed = subprocess.check_output(["tesseract", "--list-langs"], env=os.environ, text=True).splitlines()
    if not {"eng", "tam"} <= set(listed):
        pytest.skip("Install English and Tamil Tesseract language data")
    data = screenshot()
    if kind == "pdf":
        with fitz.open() as pdf:
            page = pdf.new_page(width=500, height=130)
            page.insert_image(page.rect, stream=data)
            data = pdf.tobytes()
    _, pages = extract(f"scan.{kind}", data)
    assert "APPLICATION DEADLINE" in pages[0]["text"]


def test_actual_tamil_ocr():
    if not shutil.which("tesseract"):
        pytest.skip("Tesseract is unavailable")
    listed = subprocess.check_output(["tesseract", "--list-langs"], text=True).splitlines()
    if not {"eng", "tam"} <= set(listed):
        pytest.skip("Install English and Tamil Tesseract language data")
    try:
        font = ImageFont.truetype("NotoSansTamil-Regular.ttf", 64)
    except OSError:
        pytest.skip("Install Noto Sans Tamil")
    image = Image.new("RGB", (1300, 270), "white")
    ImageDraw.Draw(image).text((60, 80), "தமிழ் மொழி வணக்கம்", fill="black", font=font)
    stream = io.BytesIO()
    image.save(stream, "PNG")
    _, pages = extract("tamil.png", stream.getvalue())
    assert "தமிழ்" in pages[0]["text"]


@pytest.mark.parametrize("upstream,status", [(401, 401), (503, 503)])
def test_real_auth_dependency_propagates_upstream_codes(monkeypatch, upstream, status):
    monkeypatch.setattr(services.settings(), "supabase_url", "http://database.example")
    monkeypatch.setattr(services.settings(), "supabase_key", "publishable-test-key")
    client_class = httpx.AsyncClient

    def auth_failure(request):
        assert request.url.path == "/auth/v1/user"
        assert request.headers["authorization"] == "Bearer invalid"
        return httpx.Response(upstream)

    transport = httpx.MockTransport(auth_failure)
    monkeypatch.setattr(services.httpx, "AsyncClient", lambda **kwargs: client_class(transport=transport, **kwargs))
    with TestClient(main.app) as test_client:
        response = test_client.get("/documents", headers={"Authorization": "Bearer invalid"})
    assert response.status_code == status

def test_ai_quota_and_retry_header(client):
    for _ in range(8):
        assert client.post(f"/documents/{DOC}/actions", headers=HEADERS, json={"mode": "summarize"}).status_code == 200
    limited = client.post(f"/documents/{DOC}/actions", headers=HEADERS, json={"mode": "summarize"})
    assert limited.status_code == 429
    assert limited.headers["retry-after"] == "60"


def test_validation_does_not_echo_values(client):
    response = client.post(f"/documents/{DOC}/actions", headers=HEADERS, json={"mode": "personal-content"})
    assert response.status_code == 422
    assert "personal-content" not in response.text


def test_sectioning_preserves_tamil_and_request_budget():
    from app.documents import text_sections
    source = ("தமிழ் மொழி மற்றும் English documents. " * 1800)[:39994]
    sections = list(text_sections(source))
    assert len(sections) <= 8
    assert all(len(section) <= 5000 for section in sections)
    assert "".join(sections) == source


@pytest.mark.parametrize("upstream,expected", [(429, 429), (401, 503), (403, 503), (404, 503), (None, 504)])
def test_provider_recoverable_errors(client, monkeypatch, upstream, expected):
    main.app.dependency_overrides.clear()
    config = services.settings()
    monkeypatch.setattr(config, "ai_api_key", "test")
    monkeypatch.setattr(config, "ai_model", "test-model")
    monkeypatch.setattr(config, "ai_base_url", "https://example.invalid/v1")

    def respond(request):
        if upstream is None:
            raise httpx.ReadTimeout("slow", request=request)
        return httpx.Response(upstream, headers={"Retry-After": "13"}, json={"error": "private provider diagnostics"})

    factory = httpx.AsyncClient
    transport = httpx.MockTransport(respond)
    monkeypatch.setattr(services.httpx, "AsyncClient", lambda **kwargs: factory(transport=transport, **kwargs))
    result = client.post(f"/documents/{DOC}/actions", headers=HEADERS, json={"mode": "summarize"})
    assert result.status_code == expected
    assert "private provider diagnostics" not in result.text
    if upstream == 429:
        assert result.headers["retry-after"] == "13"


def test_real_ocr_fallback_when_vision_unavailable(client):
    from fastapi import HTTPException
    langs = subprocess.check_output(["tesseract", "--list-langs"], text=True)
    if "tam" not in langs.splitlines() or "eng" not in langs.splitlines():
        pytest.skip("install English and Tamil OCR")
    class QuotaProvider:
        async def generate(self, *_args):
            raise HTTPException(429, "Quota exhausted")

    main.app.dependency_overrides[main.model_provider] = QuotaProvider
    reply = client.post("/screen", headers=HEADERS, files={"file": ("screen.png", screenshot())})
    assert reply.status_code == 200
    assert "APPLICATION DEADLINE" in reply.json()["text"]
    assert "Showing detected text only" in reply.json()["notice"]


@pytest.mark.parametrize("upstream,expected", [(429, 429), (403, 503), (503, 503), (None, 504)])
def test_embedding_failure_is_actionable(monkeypatch, upstream, expected):
    import asyncio
    from fastapi import HTTPException
    config = services.settings()
    monkeypatch.setattr(config, "embedding_url", "https://example.invalid/embed")
    monkeypatch.setattr(config, "embedding_key", "test")

    def respond(request):
        if upstream is None:
            raise httpx.ReadTimeout("slow", request=request)
        return httpx.Response(upstream)

    factory = httpx.AsyncClient
    transport = httpx.MockTransport(respond)
    monkeypatch.setattr(services.httpx, "AsyncClient", lambda **kwargs: factory(transport=transport, **kwargs))
    with pytest.raises(HTTPException) as caught:
        asyncio.run(services.embed(["sample"]))
    assert caught.value.status_code == expected


def test_tamil_translation_retries_mixed_script(client):
    class TranslationProvider:
        attempts = 0

        async def generate(self, instruction, data, image=None):
            self.attempts += 1
            assert "standard written Tamil" in instruction
            return "விண்ணப்பம் आवेदन" if self.attempts == 1 else "விண்ணப்பிக்க கடைசி நாள் ஜனவரி 12."

    provider = TranslationProvider()
    main.app.dependency_overrides[main.model_provider] = lambda: provider
    response = client.post(f"/documents/{DOC}/actions", headers=HEADERS,
                           json={"mode": "translate", "language": "ta"})
    assert response.status_code == 200
    assert provider.attempts == 2
    assert response.json()["text"] == "விண்ணப்பிக்க கடைசி நாள் ஜனவரி 12."


def test_tamil_audio_returns_a_real_wave(client):
    import shutil
    import wave

    if not shutil.which("espeak-ng"):
        pytest.skip("Install eSpeak NG to test real Tamil audio.")
    audio = client.post("/speech/tamil", headers=HEADERS, json={"text": "வணக்கம், தமிழ் மொழி."})
    assert audio.status_code == 200
    assert audio.headers["content-type"] == "audio/wav"
    with wave.open(io.BytesIO(audio.content)) as wave_file:
        assert wave_file.getnframes() > 1000
        assert wave_file.getframerate() > 8000


def test_tamil_audio_requires_authentication_and_obeys_excerpt_limit(client):
    assert client.post("/speech/tamil", json={"text": "தமிழ்"}).status_code == 401
    assert client.post("/speech/tamil", headers=HEADERS, json={"text": "தமிழ்" * 601}).status_code == 422


def test_screenshot_adaptive_encoding():
    from app.documents import fit_image

    image = Image.effect_noise((2000, 1400), 65).convert("RGB")
    result = fit_image(image)
    assert result.startswith(b"\xff\xd8")
    assert max(Image.open(io.BytesIO(result)).size) == 1800


def test_embedding_retries_an_explicit_warmup(monkeypatch):
    import asyncio

    config = services.settings()
    monkeypatch.setattr(config, "embedding_url", "https://example.invalid/embed")
    monkeypatch.setattr(config, "embedding_key", "test")
    observed = iter([httpx.Response(503, headers={"Retry-After": "5"}),
                     httpx.Response(200, json={"vectors": [[0.1] * 384]})])
    delays = []

    async def wait(delay):
        delays.append(delay)

    factory = httpx.AsyncClient
    transport = httpx.MockTransport(lambda request: next(observed))
    monkeypatch.setattr(services.asyncio, "sleep", wait)
    monkeypatch.setattr(services.httpx, "AsyncClient", lambda **kwargs: factory(transport=transport, **kwargs))
    assert len(json.loads(asyncio.run(services.embed(["sample"]))[0])) == 384
    assert delays == [5]
