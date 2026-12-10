"""Genuine GitHub REST API client with rate-limit handling and SSRF safety."""

import base64
import time
from typing import Any, Dict, List, Optional, Tuple

import httpx

from app.core.config import get_settings
from app.core.security import sanitize_repo_path

GITHUB_API_BASE = "https://api.github.com"
_ISSUES_CACHE_TTL_SECONDS = 300.0
_issues_cache: Dict[Tuple[str, str, int], Tuple[float, List[Dict[str, Any]]]] = {}


class GitHubAPIError(Exception):
    """Structured error from GitHub API."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class GitHubClient:
    """Async GitHub REST API v3 client."""

    def __init__(self, token: Optional[str] = None) -> None:
        settings = get_settings()
        self.token = (token if token is not None else settings.github_token).strip()
        self.headers = {
            "Accept": "application/vnd.github+json",
            "User-Agent": "RepoMind-Analyzer/1.0",
            "X-GitHub-Api-Version": "2022-11-28",
        }
        if self.token:
            self.headers["Authorization"] = f"Bearer {self.token}"

    def _handle_error_response(self, resp: httpx.Response, context: str) -> None:
        if resp.status_code == 404:
            raise GitHubAPIError(
                f"Repository or resource not found ({context}). Note: private repositories are not supported without authorization.",
                status_code=404,
            )
        if resp.status_code in (403, 429):
            remaining = resp.headers.get("X-RateLimit-Remaining", "")
            reset_raw = resp.headers.get("X-RateLimit-Reset", "")
            if resp.status_code == 429 or remaining == "0":
                reset_hint = f" Resets at Unix timestamp {reset_raw}." if reset_raw else ""
                raise GitHubAPIError(
                    "GitHub API rate limit exceeded. Configure GITHUB_TOKEN in backend/.env for higher limits (5,000 req/hr)."
                    + reset_hint,
                    status_code=429,
                )
            raise GitHubAPIError(f"GitHub API access forbidden ({context}).", status_code=403)
        if resp.status_code == 401:
            raise GitHubAPIError("Invalid GITHUB_TOKEN credentials.", status_code=401)
        if resp.status_code == 409:
            raise GitHubAPIError("Repository appears to be empty (no commits yet).", status_code=400)
        if resp.status_code >= 400:
            raise GitHubAPIError(
                f"GitHub API error {resp.status_code} while {context}.",
                status_code=502,
            )

    async def get_repository(self, owner: str, repo: str) -> Dict[str, Any]:
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=False) as client:
            try:
                resp = await client.get(
                    f"{GITHUB_API_BASE}/repos/{owner}/{repo}",
                    headers=self.headers,
                )
            except httpx.RequestError as exc:
                raise GitHubAPIError(f"Network error contacting GitHub: {exc}", status_code=502) from exc

        self._handle_error_response(resp, f"fetching {owner}/{repo}")
        data = resp.json()
        if data.get("private"):
            raise GitHubAPIError("Private repositories are not supported.", status_code=403)
        return data

    async def get_branch_sha(self, owner: str, repo: str, branch: str) -> str:
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=False) as client:
            try:
                resp = await client.get(
                    f"{GITHUB_API_BASE}/repos/{owner}/{repo}/branches/{branch}",
                    headers=self.headers,
                )
            except httpx.RequestError as exc:
                raise GitHubAPIError(f"Network error fetching branch {branch}: {exc}", status_code=502) from exc

        self._handle_error_response(resp, f"fetching branch {branch}")
        data = resp.json()
        return data["commit"]["sha"]

    async def get_languages(self, owner: str, repo: str) -> Dict[str, int]:
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=False) as client:
            try:
                resp = await client.get(
                    f"{GITHUB_API_BASE}/repos/{owner}/{repo}/languages",
                    headers=self.headers,
                )
            except httpx.RequestError:
                return {}
        if resp.status_code >= 400:
            return {}
        return resp.json()

    async def get_tree(self, owner: str, repo: str, commit_sha: str) -> List[Dict[str, Any]]:
        async with httpx.AsyncClient(timeout=30.0, follow_redirects=False) as client:
            try:
                resp = await client.get(
                    f"{GITHUB_API_BASE}/repos/{owner}/{repo}/git/trees/{commit_sha}",
                    params={"recursive": "1"},
                    headers=self.headers,
                )
            except httpx.RequestError as exc:
                raise GitHubAPIError(f"Network error fetching repository tree: {exc}", status_code=502) from exc

        self._handle_error_response(resp, "fetching repository file tree")
        data = resp.json()
        return data.get("tree", [])

    async def get_file_content(
        self, client: httpx.AsyncClient, owner: str, repo: str, path: str, ref: str
    ) -> Optional[str]:
        safe_path = sanitize_repo_path(path)
        if not safe_path:
            return None
        try:
            resp = await client.get(
                f"{GITHUB_API_BASE}/repos/{owner}/{repo}/contents/{safe_path}",
                params={"ref": ref},
                headers=self.headers,
            )
        except httpx.RequestError:
            return None

        if resp.status_code != 200:
            return None

        data = resp.json()
        if not isinstance(data, dict) or data.get("type") != "file":
            return None

        encoding = data.get("encoding")
        content_raw = data.get("content", "")
        if encoding == "base64" and content_raw:
            try:
                decoded = base64.b64decode(content_raw)
                return decoded.decode("utf-8", errors="replace")
            except Exception:
                return None
        return None

    async def get_open_issues(self, owner: str, repo: str, per_page: int = 50) -> List[Dict[str, Any]]:
        """Fetch genuine open GitHub issues (excluding PRs) with short-lived TTL caching."""
        cache_key = (owner.lower(), repo.lower(), per_page)
        cached = _issues_cache.get(cache_key)
        now = time.monotonic()
        if cached and (now - cached[0]) < _ISSUES_CACHE_TTL_SECONDS:
            return cached[1]

        async with httpx.AsyncClient(timeout=20.0, follow_redirects=False) as client:
            try:
                resp = await client.get(
                    f"{GITHUB_API_BASE}/repos/{owner}/{repo}/issues",
                    params={"state": "open", "per_page": per_page, "sort": "updated", "direction": "desc"},
                    headers=self.headers,
                )
            except httpx.RequestError as exc:
                raise GitHubAPIError(f"Network error fetching issues: {exc}", status_code=502) from exc

        self._handle_error_response(resp, "fetching open issues")
        items = resp.json()
        # GitHub's /issues endpoint includes PRs with a "pull_request" key; exclude them
        filtered = [item for item in items if "pull_request" not in item]
        _issues_cache[cache_key] = (now, filtered)
        return filtered

    async def get_rate_limit(self) -> Dict[str, Any]:
        """Return safe GitHub REST API core rate-limit status without exposing credentials."""
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=False) as client:
            try:
                resp = await client.get(
                    f"{GITHUB_API_BASE}/rate_limit",
                    headers=self.headers,
                )
            except httpx.RequestError as exc:
                raise GitHubAPIError(f"Network error checking GitHub rate limit: {exc}", status_code=502) from exc

        self._handle_error_response(resp, "checking rate limit")
        core = resp.json().get("resources", {}).get("core", {})
        return {
            "authenticated": bool(self.token),
            "limit": core.get("limit"),
            "remaining": core.get("remaining"),
            "used": core.get("used"),
            "reset": core.get("reset"),
        }

    async def get_open_pulls(self, owner: str, repo: str, per_page: int = 25) -> List[Dict[str, Any]]:
        """Fetch open pull requests for a repository."""
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=False) as client:
            try:
                resp = await client.get(
                    f"{GITHUB_API_BASE}/repos/{owner}/{repo}/pulls",
                    params={"state": "open", "per_page": per_page, "sort": "updated", "direction": "desc"},
                    headers=self.headers,
                )
            except httpx.RequestError as exc:
                raise GitHubAPIError(f"Network error fetching pull requests: {exc}", status_code=502) from exc

        self._handle_error_response(resp, "fetching open pull requests")
        return resp.json()

    async def get_pull_files(self, owner: str, repo: str, pull_number: int) -> List[Dict[str, Any]]:
        """Fetch changed files and diff patches for a specific pull request."""
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=False) as client:
            try:
                resp = await client.get(
                    f"{GITHUB_API_BASE}/repos/{owner}/{repo}/pulls/{pull_number}/files",
                    params={"per_page": 30},
                    headers=self.headers,
                )
            except httpx.RequestError as exc:
                raise GitHubAPIError(f"Network error fetching PR #{pull_number} files: {exc}", status_code=502) from exc

        self._handle_error_response(resp, f"fetching PR #{pull_number} files")
        return resp.json()

    async def get_contributors(self, owner: str, repo: str, per_page: int = 10) -> List[Dict[str, Any]]:
        """Fetch top public contributors for repository activity signals."""
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=False) as client:
            try:
                resp = await client.get(
                    f"{GITHUB_API_BASE}/repos/{owner}/{repo}/contributors",
                    params={"per_page": per_page},
                    headers=self.headers,
                )
            except httpx.RequestError:
                return []
        if resp.status_code != 200:
            return []
        return [
            {
                "login": c.get("login"),
                "avatar_url": c.get("avatar_url"),
                "html_url": c.get("html_url"),
                "contributions": c.get("contributions", 0),
            }
            for c in resp.json()
            if isinstance(c, dict)
        ]
