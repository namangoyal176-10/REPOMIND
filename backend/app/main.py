"""RepoMind FastAPI application entrypoint."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router as v1_router
from app.core.config import get_settings
from app.core.database import init_db, is_sqlite
from app.schemas.api_schemas import HealthResponse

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
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(v1_router)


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
