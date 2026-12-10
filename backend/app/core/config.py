"""Application configuration loaded from environment variables."""

import os
from functools import lru_cache
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed configuration for RepoMind backend."""

    model_config = SettingsConfigDict(
        env_file=(".env", "app/.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "RepoMind API"
    app_version: str = "0.1.0"
    environment: str = "development"

    # GitHub
    github_token: str = Field(default="", alias="GITHUB_TOKEN")
    github_client_id: str = Field(default="", alias="GITHUB_CLIENT_ID")
    github_client_secret: str = Field(default="", alias="GITHUB_CLIENT_SECRET")
    session_secret: str = Field(default="", alias="SESSION_SECRET")
    frontend_url: str = Field(default="http://localhost:3000", alias="FRONTEND_URL")
    backend_url: str = Field(default="http://localhost:8000", alias="BACKEND_URL")

    # Gemini AI
    gemini_api_key: str = Field(default="", alias="GEMINI_API_KEY")
    chat_model: str = Field(default="gemini-3.5-flash-lite", alias="CHAT_MODEL")
    embedding_model: str = Field(default="gemini-embedding-001", alias="EMBEDDING_MODEL")

    # Database
    database_url: str = Field(default="sqlite:///./repomind.db", alias="DATABASE_URL")

    # Security & Resource Limits
    allowed_origins: str = Field(
        default="http://localhost:3000,http://127.0.0.1:3000",
        alias="ALLOWED_ORIGINS",
    )
    max_source_files: int = Field(default=300, alias="MAX_SOURCE_FILES")
    max_file_size_bytes: int = Field(default=204_800, alias="MAX_FILE_SIZE_BYTES")
    max_total_source_bytes: int = Field(default=10_485_760, alias="MAX_TOTAL_SOURCE_BYTES")
    analysis_timeout_seconds: int = Field(default=120, alias="ANALYSIS_TIMEOUT_SECONDS")
    rate_limit_per_minute: int = Field(default=60, alias="RATE_LIMIT_PER_MINUTE")

    @property
    def effective_database_url(self) -> str:
        url = (self.database_url or "").strip()
        if url.startswith("postgres://"):
            return "postgresql+psycopg://" + url[len("postgres://"):]
        if url.startswith("postgresql://"):
            return "postgresql+psycopg://" + url[len("postgresql://"):]
        if (not url or url == "sqlite:///./repomind.db") and os.environ.get("VERCEL"):
            return "sqlite:////tmp/repomind.db"
        return url or "sqlite:///./repomind.db"

    @property
    def cors_origins(self) -> List[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def ai_enabled(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_api_key.strip())

    @property
    def oauth_enabled(self) -> bool:
        return bool(self.github_client_id.strip() and self.github_client_secret.strip())


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()
