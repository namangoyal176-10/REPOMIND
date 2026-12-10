"""Stateless HMAC-SHA256 signed HTTP-only session cookie utilities."""

import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import Any, Dict, Optional

from app.core.config import get_settings

SESSION_COOKIE_NAME = "repomind_session"
OAUTH_STATE_COOKIE_NAME = "repomind_oauth_state"
SESSION_TTL_SECONDS = 7 * 24 * 3600

# Ephemeral fallback secret for local dev when SESSION_SECRET is unset
_FALLBACK_SECRET = secrets.token_hex(32)


def _get_signing_key() -> bytes:
    settings = get_settings()
    raw = settings.session_secret.strip() or _FALLBACK_SECRET
    return raw.encode("utf-8")


def sign_payload(payload: Dict[str, Any], ttl_seconds: int = SESSION_TTL_SECONDS) -> str:
    """Create a URL-safe HMAC-SHA256 signed token with expiration."""
    data = dict(payload)
    data["exp"] = int(time.time()) + ttl_seconds
    encoded = base64.urlsafe_b64encode(json.dumps(data, separators=(",", ":")).encode("utf-8")).decode("ascii")
    sig = hmac.new(_get_signing_key(), encoded.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{encoded}.{sig}"


def verify_token(token: Optional[str]) -> Optional[Dict[str, Any]]:
    """Verify signature and expiration; return decoded dict or None."""
    if not token or "." not in token:
        return None
    try:
        encoded, sig = token.rsplit(".", 1)
        expected = hmac.new(_get_signing_key(), encoded.encode("ascii"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            return None
        raw = base64.urlsafe_b64decode(encoded.encode("ascii"))
        data = json.loads(raw.decode("utf-8"))
        if not isinstance(data, dict) or data.get("exp", 0) < int(time.time()):
            return None
        return data
    except Exception:
        return None
