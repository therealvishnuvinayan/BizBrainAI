"""Password hashing, opaque revocable sessions, and persistent request budgets."""

import hashlib
import hmac
import secrets
import time
from typing import Annotated

from fastapi import Depends, HTTPException, Request, Response
from pydantic import BaseModel

from bizbrain_api.config import get_settings
from bizbrain_api.store import connect

COOKIE = "bizbrain_session"
SESSION_SECONDS = 7 * 24 * 60 * 60


class User(BaseModel):
    id: str
    email: str
    name: str
    created_at: int


def digest(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def password_hash(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    key = hashlib.scrypt(
        password.encode(), salt=bytes.fromhex(salt), n=32768, r=8, p=3, maxmem=67108864
    )
    return f"scrypt${salt}${key.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algorithm, salt, _ = stored.split("$")
        return algorithm == "scrypt" and hmac.compare_digest(password_hash(password, salt), stored)
    except (ValueError, TypeError):
        return False


def require_user(request: Request) -> User:
    token = request.cookies.get(COOKIE, "")
    if not token or len(token) > 100:
        raise HTTPException(401, "Please sign in to continue.")
    with connect() as db:
        row = db.execute(
            "SELECT u.id, u.email, u.name, u.created_at FROM users u "
            "JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=? AND s.expires_at>?",
            (digest(token), int(time.time())),
        ).fetchone()
    if row is None:
        raise HTTPException(401, "Your session has expired. Please sign in again.")
    return User(**dict(row))


CurrentUser = Annotated[User, Depends(require_user)]


def start_session(
    response: Response, user_id: str, previous: str = "", expected_hash: str | None = None
) -> None:
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    with connect() as db:
        db.execute("BEGIN IMMEDIATE")
        if expected_hash is not None:
            row = db.execute("SELECT password_hash FROM users WHERE id=?", (user_id,)).fetchone()
            if row is None or not hmac.compare_digest(row[0], expected_hash):
                raise HTTPException(401, "Credentials changed. Please sign in again.")
        db.execute(
            "DELETE FROM sessions WHERE expires_at<=? OR token_hash=?", (now, digest(previous))
        )
        db.execute(
            "INSERT INTO sessions VALUES (?, ?, ?)", (digest(token), user_id, now + SESSION_SECONDS)
        )
    response.set_cookie(
        COOKIE,
        token,
        max_age=SESSION_SECONDS,
        httponly=True,
        secure=get_settings().cookie_secure,
        samesite="lax",
        path="/",
    )


def rate_limit(buckets: list[tuple[str, int, int]]) -> None:
    """Reserve all budgets atomically, including in concurrent worker processes."""
    now = int(time.time())
    with connect() as db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("DELETE FROM request_limits WHERE created_at<?", (now - 86400,))
        for bucket, limit, window in buckets:
            count = db.execute(
                "SELECT COUNT(*) FROM request_limits WHERE bucket=? AND created_at>?",
                (bucket, now - window),
            ).fetchone()[0]
            if count >= limit:
                raise HTTPException(
                    429,
                    "Request limit reached. Please try again later.",
                    headers={"Retry-After": str(window)},
                )
        db.executemany(
            "INSERT INTO request_limits VALUES (?, ?)", [(b, now) for b, _, _ in buckets]
        )


def reserve_ai(user: CurrentUser) -> None:
    settings = get_settings()
    rate_limit(
        [
            (f"ai:{user.id}", settings.ai_user_daily_limit, 86400),
            ("ai:global", settings.ai_global_daily_limit, 86400),
        ]
    )
