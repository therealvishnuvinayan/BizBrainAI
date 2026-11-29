import json
import time
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict

from bizbrain_api import sample
from bizbrain_api.ai.schemas import AskRequest, AskResponse
from bizbrain_api.ai.service import ask_question
from bizbrain_api.auth import CurrentUser, reserve_ai
from bizbrain_api.config import get_settings
from bizbrain_api.store import connect


def require_sample() -> None:
    if get_settings().data_source != "sample":
        raise HTTPException(409, "The portfolio workspace requires DATA_SOURCE=sample.")


router = APIRouter(
    prefix="/api/v1/workspace", tags=["workspace"], dependencies=[Depends(require_sample)]
)


def saved(row) -> dict:
    result = json.loads(row["response"]) if row["response"] else None
    return {
        "id": row["id"],
        "question": row["question"],
        "created_at": row["created_at"],
        "bookmarked": bool(row["bookmarked"]),
        "result": result,
        "state": "complete"
        if result
        else ("interrupted" if int(time.time()) - row["created_at"] > 180 else "running"),
    }


@router.get("")
def overview(user: CurrentUser) -> dict:
    rows = sample.orders()
    with connect() as db:
        recent = db.execute(
            "SELECT * FROM investigations WHERE user_id=? "
            "ORDER BY created_at DESC, id DESC LIMIT 5",
            (user.id,),
        ).fetchall()
        used = db.execute(
            "SELECT COUNT(*) FROM request_limits WHERE bucket=? AND created_at>?",
            (f"ai:{user.id}", int(time.time()) - 86400),
        ).fetchone()[0]
    settings = get_settings()
    return {
        "business": {"name": sample.NAME, "slug": sample.SLUG},
        "snapshot_at": sample.SNAPSHOT,
        "ai_available": bool(
            settings.openai_api_key and settings.openai_api_key.get_secret_value().strip()
        ),
        "remaining_questions": max(0, settings.ai_user_daily_limit - used),
        "metrics": {
            "orders": len(rows),
            "fulfilled": sum(r["status"] == "fulfilled" for r in rows),
            "needs_attention": sum(
                r["status"] in {"awaiting_stock", "address_review"} for r in rows
            ),
            "order_value_cents": sum(r["value_cents"] for r in rows if r["status"] != "cancelled"),
        },
        "recent": [saved(row) for row in recent],
    }


@router.get("/orders")
def orders(user: CurrentUser, search: Annotated[str, Query(max_length=100)] = "") -> list[dict]:
    term = search.strip().lower()
    return [
        row
        for row in sample.orders()
        if term in f"{row['external_order_id']} {row['customer']} {row['status']}".lower()
    ]


@router.get("/orders/{order_id}")
def order(order_id: str, user: CurrentUser) -> dict:
    row = sample.order(order_id)
    if row is None:
        raise HTTPException(404, "Order not found.")
    return row


@router.get("/investigations")
def investigations(
    user: CurrentUser,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> dict:
    with connect() as db:
        rows = db.execute(
            "SELECT * FROM investigations WHERE user_id=? "
            "ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?",
            (user.id, limit + 1, offset),
        ).fetchall()
    return {"items": [saved(row) for row in rows[:limit]], "has_more": len(rows) > limit}


@router.get("/investigations/{investigation_id}")
def investigation(investigation_id: UUID, user: CurrentUser) -> dict:
    with connect() as db:
        row = db.execute(
            "SELECT * FROM investigations WHERE id=? AND user_id=?",
            (str(investigation_id), user.id),
        ).fetchone()
    if row is None:
        raise HTTPException(404, "Investigation not found.")
    return saved(row)


@router.post("/investigations", status_code=201, dependencies=[Depends(reserve_ai)])
def investigate(body: AskRequest, user: CurrentUser) -> dict:
    investigation_id = str(uuid4())
    with connect() as db:
        db.execute(
            "INSERT INTO investigations (id, user_id, question, created_at) VALUES (?, ?, ?, ?)",
            (investigation_id, user.id, body.question, int(time.time())),
        )
    try:
        result = ask_question(body.question)
    except Exception:
        result = AskResponse(
            answer="The investigation could not finish. Please try again.", status="error"
        )
    with connect() as db:
        db.execute(
            "UPDATE investigations SET response=? WHERE id=?",
            (result.model_dump_json(), investigation_id),
        )
    return investigation(UUID(investigation_id), user)


class Bookmark(BaseModel):
    model_config = ConfigDict(extra="forbid")
    bookmarked: bool


@router.patch("/investigations/{investigation_id}")
def bookmark(investigation_id: UUID, body: Bookmark, user: CurrentUser) -> dict:
    with connect() as db:
        cursor = db.execute(
            "UPDATE investigations SET bookmarked=? WHERE id=? AND user_id=?",
            (body.bookmarked, str(investigation_id), user.id),
        )
        if not cursor.rowcount:
            raise HTTPException(404, "Investigation not found.")
    return investigation(investigation_id, user)


@router.delete("/investigations/{investigation_id}", status_code=204)
def delete(investigation_id: UUID, user: CurrentUser) -> None:
    with connect() as db:
        cursor = db.execute(
            "DELETE FROM investigations WHERE id=? AND user_id=?", (str(investigation_id), user.id)
        )
        if not cursor.rowcount:
            raise HTTPException(404, "Investigation not found.")
