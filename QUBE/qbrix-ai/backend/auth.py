"""
QBRIX AI — Authentication Module
Handles JWT token creation/verification, password hashing,
rate limiting, and API key validation.
"""

import os
import hashlib
import hmac
import secrets
import time
from datetime import datetime, timedelta
from typing import Optional, Dict

from fastapi import HTTPException, Security, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

# ── JWT-like token using HMAC (no external jwt lib needed) ──────────────────
SECRET_KEY = os.getenv("SECRET_KEY", secrets.token_hex(32))
TOKEN_EXPIRE_HOURS = 72

# Optional: in-memory user store for demo (replace with DB in production)
_USERS: Dict[str, dict] = {}

# In-memory rate limiter: { ip: [timestamps] }
_RATE_LIMIT: Dict[str, list] = {}
RATE_LIMIT_REQUESTS = int(os.getenv("RATE_LIMIT_REQUESTS", "30"))   # requests
RATE_LIMIT_WINDOW   = int(os.getenv("RATE_LIMIT_WINDOW",   "60"))   # seconds

security = HTTPBearer(auto_error=False)


# ── Password Hashing ─────────────────────────────────────────────────────────

def hash_password(password: str) -> str:
    """Hash a password using PBKDF2-HMAC-SHA256."""
    salt = secrets.token_hex(16)
    dk   = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 260_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, hashed: str) -> bool:
    """Verify a password against its hash."""
    try:
        salt, dk_hex = hashed.split("$", 1)
        dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 260_000)
        return hmac.compare_digest(dk.hex(), dk_hex)
    except Exception:
        return False


# ── Token Management ─────────────────────────────────────────────────────────

def create_token(user_id: str, email: str) -> str:
    """Create a signed HMAC token with expiry."""
    expire = int((datetime.utcnow() + timedelta(hours=TOKEN_EXPIRE_HOURS)).timestamp())
    payload = f"{user_id}:{email}:{expire}"
    sig = hmac.new(SECRET_KEY.encode(), payload.encode(), hashlib.sha256).hexdigest()
    # Encode as: payload_b64.signature (simplified, not base64 for clarity)
    return f"{payload}.{sig}"


def verify_token(token: str) -> Optional[dict]:
    """Verify token and return payload if valid."""
    try:
        parts = token.rsplit(".", 1)
        if len(parts) != 2:
            return None
        payload, sig = parts
        expected_sig = hmac.new(SECRET_KEY.encode(), payload.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            return None
        user_id, email, expire_str = payload.split(":", 2)
        if int(expire_str) < int(time.time()):
            return None
        return {"user_id": user_id, "email": email}
    except Exception:
        return None


# ── User Store (In-Memory Demo — Replace with DB) ────────────────────────────

def create_user(name: str, email: str, password: str) -> dict:
    """Register a new user."""
    if email in _USERS:
        raise HTTPException(status_code=409, detail="Email already registered.")
    user_id = secrets.token_hex(8)
    _USERS[email] = {
        "user_id":  user_id,
        "name":     name,
        "email":    email,
        "password": hash_password(password),
        "created":  datetime.utcnow().isoformat(),
    }
    return _USERS[email]


def authenticate_user(email: str, password: str) -> dict:
    """Verify login credentials."""
    user = _USERS.get(email)
    if not user or not verify_password(password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    return user


# ── FastAPI Dependency — Verify Bearer Token ─────────────────────────────────

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Security(security),
) -> Optional[dict]:
    """Dependency: validates the bearer token (optional auth)."""
    if credentials is None:
        return None  # Allow unauthenticated for demo
    payload = verify_token(credentials.credentials)
    if payload is None:
        # Check if it's a direct OpenAI API key passed as auth
        if credentials.credentials.startswith("sk-"):
            return {"user_id": "api_user", "email": "api@qbrix.ai", "api_key": credentials.credentials}
        raise HTTPException(status_code=401, detail="Invalid or expired token.")
    return payload


# ── Rate Limiter ─────────────────────────────────────────────────────────────

def check_rate_limit(request: Request):
    """Simple in-memory rate limiter. Raises 429 if exceeded."""
    ip = request.client.host if request.client else "unknown"
    now = time.time()
    window_start = now - RATE_LIMIT_WINDOW

    timestamps = _RATE_LIMIT.get(ip, [])
    # Prune old entries
    timestamps = [t for t in timestamps if t > window_start]
    timestamps.append(now)
    _RATE_LIMIT[ip] = timestamps

    if len(timestamps) > RATE_LIMIT_REQUESTS:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded. Max {RATE_LIMIT_REQUESTS} requests per {RATE_LIMIT_WINDOW}s.",
            headers={"Retry-After": str(RATE_LIMIT_WINDOW)},
        )
