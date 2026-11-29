from collections.abc import Iterator
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from bizbrain_api.config import get_settings
from bizbrain_api.database import get_session
from bizbrain_api.sample import orders
from bizbrain_api.schemas import StatusRead
from bizbrain_api.store import connect

router = APIRouter(tags=["health"])


def get_readiness_session() -> Iterator[Session | None]:
    if get_settings().data_source == "sample":
        yield None
    else:
        yield from get_session()


@router.get("/health", response_model=StatusRead)
def health() -> StatusRead:
    return StatusRead(status="ok")


@router.get("/ready", response_model=StatusRead)
def ready(session: Annotated[Session | None, Depends(get_readiness_session)]) -> StatusRead:
    if session is None:
        with connect() as db:
            db.execute("SELECT 1").fetchone()
        orders()
    else:
        session.execute(text("SELECT 1")).scalar_one()
    return StatusRead(status="ready")
