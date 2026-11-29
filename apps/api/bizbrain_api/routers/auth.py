import sqlite3
import time
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from bizbrain_api.auth import (
    COOKIE,
    CurrentUser,
    User,
    digest,
    password_hash,
    rate_limit,
    start_session,
    verify_password,
)
from bizbrain_api.store import connect

router = APIRouter(prefix="/api/v1/auth", tags=["accounts"])
Email = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, to_lower=True, max_length=254, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$"
    ),
]
Password = Annotated[str, Field(min_length=12, max_length=128)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]


class Login(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: Email
    password: Annotated[str, Field(min_length=1, max_length=128)]


class Register(Login):
    name: Name
    password: Password


class Profile(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Name


class PasswordChange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    current_password: Annotated[str, Field(min_length=1, max_length=128)]
    new_password: Password


@router.post("/register", response_model=User, status_code=201)
def register(body: Register, request: Request, response: Response) -> User:
    rate_limit([("registration:global", 100, 3600)])
    user = User(id=str(uuid4()), name=body.name, email=body.email, created_at=int(time.time()))
    hashed = password_hash(body.password)
    try:
        with connect() as db:
            db.execute(
                "INSERT INTO users VALUES (?, ?, ?, ?, ?)",
                (user.id, user.email, user.name, hashed, user.created_at),
            )
    except sqlite3.IntegrityError:
        raise HTTPException(
            409, "An account cannot be created with this email. Try signing in."
        ) from None
    start_session(response, user.id, request.cookies.get(COOKIE, ""), hashed)
    return user


@router.post("/login", response_model=User)
def login(body: Login, request: Request, response: Response) -> User:
    rate_limit([(f"login:{digest(body.email)}", 10, 900), ("login:global", 200, 900)])
    with connect() as db:
        row = db.execute("SELECT * FROM users WHERE email=?", (body.email,)).fetchone()
    # Apply the same expensive KDF even when an account does not exist.
    stored = row["password_hash"] if row else "scrypt$" + "0" * 32 + "$" + "0" * 128
    valid = verify_password(body.password, stored)
    if row is None or not valid:
        raise HTTPException(401, "Email or password is incorrect.")
    user = User(**dict(row))
    start_session(response, user.id, request.cookies.get(COOKIE, ""), stored)
    return user


@router.get("/me", response_model=User)
def me(user: CurrentUser) -> User:
    return user


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response) -> None:
    with connect() as db:
        db.execute(
            "DELETE FROM sessions WHERE token_hash=?", (digest(request.cookies.get(COOKIE, "")),)
        )
    response.delete_cookie(COOKIE, path="/", httponly=True, secure=False, samesite="lax")


@router.patch("/profile", response_model=User)
def profile(body: Profile, user: CurrentUser) -> User:
    with connect() as db:
        db.execute("UPDATE users SET name=? WHERE id=?", (body.name, user.id))
    return user.model_copy(update={"name": body.name})


@router.post("/password", status_code=204)
def change_password(body: PasswordChange, user: CurrentUser, response: Response) -> None:
    rate_limit([(f"password:{user.id}", 5, 900)])
    with connect() as db:
        row = db.execute("SELECT password_hash FROM users WHERE id=?", (user.id,)).fetchone()
    if not verify_password(body.current_password, row["password_hash"]):
        raise HTTPException(400, "Current password is incorrect.")
    hashed = password_hash(body.new_password)
    with connect() as db:
        cursor = db.execute(
            "UPDATE users SET password_hash=? WHERE id=? AND password_hash=?",
            (hashed, user.id, row["password_hash"]),
        )
        if not cursor.rowcount:
            raise HTTPException(409, "Credentials changed. Please sign in again.")
        db.execute("DELETE FROM sessions WHERE user_id=?", (user.id,))
    start_session(response, user.id, expected_hash=hashed)
