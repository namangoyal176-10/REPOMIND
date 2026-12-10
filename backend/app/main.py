"""RepoMind FastAPI application entrypoint."""

import os
import sys
from contextlib import asynccontextmanager
from pathlib import Path

# Ensure `backend/` is on sys.path for serverless runtimes (e.g. Vercel)
_BACKEND_ROOT = str(Path(__file__).resolve().parent.parent)
if _BACKEND_ROOT not in sys.path:
    sys.path.insert(0, _BACKEND_ROOT)

from fastapi import FastAPI, Request  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402

from app.api.auth_routes import auth_router  # noqa: E402
from app.api.routes import router as v1_router  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.core.database import init_db, is_sqlite  # noqa: E402
from app.schemas.api_schemas import HealthResponse  # noqa: E402

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize database tables on startup."""
    init_db()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="AI-Powered GitHub Repository Intelligence & Open-Source Contribution Assistant",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=r"https://.*\.vercel\.app" if (os.environ.get("VERCEL") or settings.environment == "production") else None,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.middleware("http")
async def ensure_database_middleware(request: Request, call_next):
    """Ensure DB tables exist even in serverless runtimes that skip ASGI lifespan."""
    if request.url.path not in ("/health", "/"):
        init_db()
    return await call_next(request)


app.include_router(v1_router)
app.include_router(auth_router)


@app.get("/", tags=["system"])
def root():
    """Root service status endpoint."""
    return {"service": settings.app_name, "version": settings.app_version, "health": "/health"}


@app.get("/health", response_model=HealthResponse, tags=["system"])
def health_check():
    """Return service health and configuration status (never exposing secrets)."""
    return HealthResponse(
        status="ok",
        version=settings.app_version,
        ai_enabled=settings.ai_enabled,
        database_type="sqlite" if is_sqlite else "postgresql+pgvector",
        github_token_configured=bool(settings.github_token.strip()),
    )
