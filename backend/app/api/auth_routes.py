"""GitHub OAuth 2.0 authentication and user profile endpoints."""

import os
import secrets
from typing import Any, Dict
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, HTTPException, Request, Response, status
from fastapi.responses import RedirectResponse

from app.core.auth import (
    OAUTH_STATE_COOKIE_NAME,
    SESSION_COOKIE_NAME,
    sign_payload,
    verify_token,
)
from app.core.config import get_settings

auth_router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


def _cookie_secure() -> bool:
    settings = get_settings()
    return bool(os.environ.get("VERCEL") or settings.environment == "production")


def _get_current_user(request: Request) -> Dict[str, Any] | None:
    token = request.cookies.get(SESSION_COOKIE_NAME)
    return verify_token(token)


@auth_router.get("/status")
def auth_status(request: Request):
    """Return OAuth availability and current authenticated user (never exposes tokens)."""
    settings = get_settings()
    user = _get_current_user(request)
    if user:
        safe_user = {
            "login": user.get("login"),
            "name": user.get("name"),
            "avatar_url": user.get("avatar_url"),
            "html_url": user.get("html_url"),
        }
    else:
        safe_user = None
    return {
        "oauth_enabled": settings.oauth_enabled,
        "authenticated": bool(safe_user),
        "user": safe_user,
    }


@auth_router.get("/github/login")
def github_login():
    """Redirect to GitHub OAuth authorization page with CSRF state cookie."""
    settings = get_settings()
    if not settings.oauth_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="GitHub OAuth is not configured. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in backend/.env.",
        )
    state = secrets.token_urlsafe(24)
    callback_url = f"{settings.backend_url.rstrip('/')}/api/v1/auth/github/callback"
    params = urlencode(
        {
            "client_id": settings.github_client_id.strip(),
            "redirect_uri": callback_url,
            "scope": "read:user",
            "state": state,
        }
    )
    resp = RedirectResponse(url=f"https://github.com/login/oauth/authorize?{params}")
    resp.set_cookie(
        key=OAUTH_STATE_COOKIE_NAME,
        value=state,
        httponly=True,
        samesite="lax",
        secure=_cookie_secure(),
        max_age=600,
    )
    return resp


@auth_router.get("/github/callback")
async def github_callback(request: Request, code: str = "", state: str = ""):
    """Exchange OAuth code for user profile and set signed HTTP-only session cookie."""
    settings = get_settings()
    if not settings.oauth_enabled:
        raise HTTPException(status_code=503, detail="GitHub OAuth is not configured.")

    expected_state = request.cookies.get(OAUTH_STATE_COOKIE_NAME, "")
    if not code or not state or not expected_state or not secrets.compare_digest(state, expected_state):
        raise HTTPException(status_code=400, detail="Invalid OAuth state or missing authorization code.")

    async with httpx.AsyncClient(timeout=15.0, follow_redirects=False) as client:
        token_resp = await client.post(
            "https://github.com/login/oauth/access_token",
            headers={"Accept": "application/json"},
            data={
                "client_id": settings.github_client_id.strip(),
                "client_secret": settings.github_client_secret.strip(),
                "code": code,
            },
        )
        if token_resp.status_code != 200:
            raise HTTPException(status_code=502, detail="Failed to exchange GitHub OAuth code.")
        access_token = token_resp.json().get("access_token")
        if not access_token:
            raise HTTPException(status_code=401, detail="GitHub OAuth authorization failed.")

        user_resp = await client.get(
            "https://api.github.com/user",
            headers={
                "Authorization": f"Bearer {access_token}",
                "Accept": "application/vnd.github+json",
                "User-Agent": "RepoMind-Auth/1.0",
            },
        )
        if user_resp.status_code != 200:
            raise HTTPException(status_code=502, detail="Failed to retrieve GitHub user profile.")
        gh_user = user_resp.json()

    session_token = sign_payload(
        {
            "login": gh_user.get("login"),
            "name": gh_user.get("name") or gh_user.get("login"),
            "avatar_url": gh_user.get("avatar_url"),
            "html_url": gh_user.get("html_url"),
        }
    )

    redirect_target = f"{settings.frontend_url.rstrip('/')}/workspace"
    resp = RedirectResponse(url=redirect_target)
    resp.delete_cookie(OAUTH_STATE_COOKIE_NAME)
    resp.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=session_token,
        httponly=True,
        samesite="lax",
        secure=_cookie_secure(),
        max_age=7 * 24 * 3600,
    )
    return resp


@auth_router.get("/repos")
async def get_user_public_repos(request: Request):
    """Fetch public repositories for the signed-in GitHub user."""
    user = _get_current_user(request)
    if not user or not user.get("login"):
        raise HTTPException(status_code=401, detail="Authentication required.")
    login = user["login"]
    settings = get_settings()
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "RepoMind-Auth/1.0",
    }
    if settings.github_token.strip():
        headers["Authorization"] = f"Bearer {settings.github_token.strip()}"

    async with httpx.AsyncClient(timeout=15.0, follow_redirects=False) as client:
        resp = await client.get(
            f"https://api.github.com/users/{login}/repos",
            params={"type": "owner", "sort": "updated", "per_page": 20},
            headers=headers,
        )
    if resp.status_code != 200:
        raise HTTPException(status_code=502, detail="Unable to fetch user repositories from GitHub.")

    return [
        {
            "full_name": r.get("full_name"),
            "html_url": r.get("html_url"),
            "description": r.get("description"),
            "language": r.get("language"),
            "stargazers_count": r.get("stargazers_count", 0),
            "updated_at": r.get("updated_at"),
        }
        for r in resp.json()
        if not r.get("private")
    ]


@auth_router.post("/logout")
def logout(response: Response):
    """Clear the signed session cookie."""
    response.delete_cookie(SESSION_COOKIE_NAME)
    return {"authenticated": False}
