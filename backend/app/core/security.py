"""Security utilities: SSRF-safe GitHub URL validation, path sanitization, secret exclusion, rate limiting."""

import posixpath
import re
import time
from collections import defaultdict, deque
from typing import Deque, Dict, Optional, Tuple
from urllib.parse import urlparse

from fastapi import HTTPException, Request, status

GITHUB_OWNER_REPO_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$")
GITHUB_REPO_NAME_RE = re.compile(r"^[A-Za-z0-9._-]{1,100}$")

# Directories always excluded from analysis
EXCLUDED_DIRS = {
    "node_modules",
    "vendor",
    ".git",
    ".venv",
    "venv",
    "__pycache__",
    ".next",
    ".nuxt",
    "dist",
    "build",
    "out",
    "target",
    "coverage",
    ".pytest_cache",
    ".mypy_cache",
    ".ruff_cache",
    "bin",
    "obj",
}

# Sensitive or binary file patterns excluded from fetching and AI context
EXCLUDED_FILENAMES = {
    ".env",
    ".env.local",
    ".env.development",
    ".env.production",
    ".env.test",
    "id_rsa",
    "id_ed25519",
    "credentials.json",
    "service-account.json",
    "secrets.json",
    "secrets.yaml",
    "secrets.yml",
    "package-lock.json",
    "yarn.lock",
    "pnpm-lock.yaml",
    "poetry.lock",
    "Cargo.lock",
    "Gemfile.lock",
    "composer.lock",
}

EXCLUDED_EXTENSIONS = {
    ".pem",
    ".key",
    ".p12",
    ".pfx",
    ".crt",
    ".cer",
    ".der",
    ".jks",
    ".keystore",
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".webp",
    ".ico",
    ".bmp",
    ".tiff",
    ".svg",
    ".mp4",
    ".mov",
    ".avi",
    ".mkv",
    ".webm",
    ".mp3",
    ".wav",
    ".ogg",
    ".flac",
    ".zip",
    ".tar",
    ".gz",
    ".bz2",
    ".xz",
    ".7z",
    ".rar",
    ".pdf",
    ".woff",
    ".woff2",
    ".ttf",
    ".otf",
    ".eot",
    ".exe",
    ".dll",
    ".so",
    ".dylib",
    ".bin",
    ".dat",
    ".db",
    ".sqlite",
    ".sqlite3",
    ".pyc",
    ".pyo",
    ".class",
    ".jar",
    ".war",
    ".o",
    ".a",
    ".wasm",
    ".min.js",
    ".min.css",
    ".map",
}

SUPPORTED_CODE_EXTENSIONS = {
    ".py": "Python",
    ".ts": "TypeScript",
    ".tsx": "TypeScript",
    ".js": "JavaScript",
    ".jsx": "JavaScript",
    ".mjs": "JavaScript",
    ".cjs": "JavaScript",
    ".go": "Go",
    ".rs": "Rust",
    ".java": "Java",
    ".kt": "Kotlin",
    ".rb": "Ruby",
    ".php": "PHP",
    ".c": "C",
    ".h": "C",
    ".cpp": "C++",
    ".hpp": "C++",
    ".cs": "C#",
    ".swift": "Swift",
    ".sql": "SQL",
    ".sh": "Shell",
    ".bash": "Shell",
    ".yml": "YAML",
    ".yaml": "YAML",
    ".json": "JSON",
    ".toml": "TOML",
    ".md": "Markdown",
    ".mdx": "Markdown",
    ".html": "HTML",
    ".css": "CSS",
    ".scss": "SCSS",
    ".dockerfile": "Docker",
}

SPECIAL_FILENAMES = {
    "Dockerfile": "Docker",
    "Makefile": "Makefile",
    "README.md": "Markdown",
    "README": "Markdown",
    "LICENSE": "Text",
    "pyproject.toml": "TOML",
    "package.json": "JSON",
    "tsconfig.json": "JSON",
    "requirements.txt": "Text",
    "go.mod": "Go",
    "Cargo.toml": "TOML",
}


def parse_and_validate_github_url(raw_url: str) -> Tuple[str, str, str]:
    """Strictly validate a public GitHub repository URL to prevent SSRF.

    Returns:
        Tuple of (owner, repo, canonical_url).
    """
    if not raw_url or not isinstance(raw_url, str):
        raise ValueError("Repository URL is required.")

    cleaned = raw_url.strip()
    if len(cleaned) > 500:
        raise ValueError("Repository URL is too long.")

    # Support shorthand owner/repo? Only accept explicit https://github.com/... per security rules
    parsed = urlparse(cleaned)
    if parsed.scheme != "https":
        raise ValueError("Only HTTPS GitHub URLs (https://github.com/<owner>/<repo>) are accepted.")
    if parsed.netloc.lower() != "github.com":
        raise ValueError("Only github.com URLs are accepted.")
    if parsed.username or parsed.password:
        raise ValueError("Credentials in URLs are not permitted.")

    path_parts = [p for p in parsed.path.strip("/").split("/") if p]
    if len(path_parts) < 2:
        raise ValueError("URL must point to a repository: https://github.com/<owner>/<repo>")

    owner = path_parts[0]
    repo = path_parts[1]
    if repo.endswith(".git"):
        repo = repo[:-4]

    if not GITHUB_OWNER_REPO_RE.match(owner):
        raise ValueError(f"Invalid GitHub owner name: {owner}")
    if not GITHUB_REPO_NAME_RE.match(repo) or repo in {".", ".."}:
        raise ValueError(f"Invalid GitHub repository name: {repo}")

    canonical = f"https://github.com/{owner}/{repo}"
    return owner, repo, canonical


def sanitize_repo_path(path: str) -> Optional[str]:
    """Normalize a repository-relative path and reject traversal/unsafe paths."""
    if not path or "\x00" in path:
        return None
    if path.startswith("/") or path.startswith("\\"):
        return None
    normalized = posixpath.normpath(path.replace("\\", "/"))
    if normalized in {".", ".."} or normalized.startswith("../") or "/../" in normalized:
        return None
    return normalized


def is_excluded_path(path: str) -> bool:
    """Return True if the file path belongs to an excluded directory, secret, or binary asset."""
    safe_path = sanitize_repo_path(path)
    if not safe_path:
        return True

    parts = safe_path.split("/")
    for part in parts[:-1]:
        if part in EXCLUDED_DIRS or part.startswith(".git"):
            return True

    filename = parts[-1]
    lower_name = filename.lower()

    if lower_name in EXCLUDED_FILENAMES or lower_name.startswith(".env."):
        return True

    if any(secret_kw in lower_name for secret_kw in (".pem", ".key", "id_rsa", "id_ed25519")):
        return True

    for ext in EXCLUDED_EXTENSIONS:
        if lower_name.endswith(ext):
            return True

    return False


def detect_language(path: str) -> Optional[str]:
    """Detect programming/markup language from filename or extension."""
    filename = path.rsplit("/", 1)[-1]
    if filename in SPECIAL_FILENAMES:
        return SPECIAL_FILENAMES[filename]
    lower = filename.lower()
    if "." not in lower:
        return None
    ext = "." + lower.rsplit(".", 1)[-1]
    return SUPPORTED_CODE_EXTENSIONS.get(ext)


def is_supported_source_file(path: str) -> bool:
    """Return True if path is non-excluded and has a supported language/config extension."""
    if is_excluded_path(path):
        return False
    return detect_language(path) is not None


class InMemoryRateLimiter:
    """Simple sliding-window per-IP rate limiter for API protection."""

    def __init__(self, max_requests_per_minute: int = 60) -> None:
        self.max_requests = max_requests_per_minute
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)

    def check(self, request: Request) -> None:
        client_ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        window_start = now - 60.0
        q = self._hits[client_ip]
        while q and q[0] < window_start:
            q.popleft()
        if len(q) >= self.max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Please wait a moment before retrying.",
            )
        q.append(now)
