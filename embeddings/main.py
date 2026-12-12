import os
import secrets
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from functools import lru_cache
from threading import Lock

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

pool = ThreadPoolExecutor(max_workers=1)
warmup = None


def prepare_model():
    model().encode(["Ready", "தமிழ்"], normalize_embeddings=True)


@asynccontextmanager
async def lifespan(application):
    global warmup
    warmup = pool.submit(prepare_model)
    yield


app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)
encode_lock = Lock()


class Batch(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=400)


@app.middleware("http")
async def protect_worker(request: Request, call_next):
    if request.url.path == "/embed" and request.method == "POST":
        key = os.environ.get("EMBEDDING_KEY")
        authorization = request.headers.get("authorization", "")
        if not key or not secrets.compare_digest(authorization.encode(), f"Bearer {key}".encode()):
            return JSONResponse({"detail": "Unauthorized"}, 401)
        length = request.headers.get("content-length", "")
        if not length.isdecimal() or len(length) > 8 or int(length) > 1_500_000:
            return JSONResponse({"detail": "Invalid embedding request size"}, 413)
    return await call_next(request)


@lru_cache
def model():
    if os.getenv("EMBEDDING_ENGINE") == "onnx":
        from onnx_encoder import OnnxEncoder
        return OnnxEncoder()
    from sentence_transformers import SentenceTransformer
    return SentenceTransformer(
        "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
        revision="e8f8c211226b894fcb81acc59f3b34ba3efd5f42",
        device="cpu",
        model_kwargs={"use_safetensors": True},
    )


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/ready")
def ready():
    if warmup is None or not warmup.done():
        raise HTTPException(503, "Embedding model is warming up.", headers={"Retry-After": "5"})
    if warmup.exception() is not None:
        raise HTTPException(503, "Embedding model startup failed. Check the worker configuration.")
    return {"status": "ready"}


@app.post("/embed")
def embed(batch: Batch):
    ready()
    if sum(map(len, batch.texts)) > 240_000:
        raise HTTPException(413, "Batch too large")
    if not encode_lock.acquire(blocking=False):
        raise HTTPException(429, "Embedding worker is busy", headers={"Retry-After": "2"})
    try:
        return {"vectors": model().encode(batch.texts, normalize_embeddings=True).tolist()}
    finally:
        encode_lock.release()
