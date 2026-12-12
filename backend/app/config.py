from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    supabase_url: str = ""
    supabase_key: str = ""
    frontend_origin: str = "http://localhost:5173"
    ai_base_url: str = ""
    ai_api_key: str = ""
    ai_model: str = ""
    ai_timeout_seconds: float = Field(55, ge=5, le=60)
    vision_model: str = ""
    embedding_url: str = ""
    embedding_key: str = ""
    embedding_max_chunks: int = Field(400, ge=1, le=400)
    embedding_timeout_seconds: float = Field(90, ge=5, le=120)
    monitor_token: str = ""
    max_upload_bytes: int = 10 * 1024 * 1024
    similarity_floor: float = 0.35


@lru_cache
def settings() -> Settings:
    return Settings()
