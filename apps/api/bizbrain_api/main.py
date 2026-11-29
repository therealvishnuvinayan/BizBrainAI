import sqlite3
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from bizbrain_api.auth import require_user, reserve_ai
from bizbrain_api.config import get_settings
from bizbrain_api.database import DatabaseConfigurationError, dispose_engine
from bizbrain_api.routers import ai, auth, businesses, health, orders, workspace


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    try:
        yield
    finally:
        dispose_engine()


app = FastAPI(title="BizBrain AI API", version="0.1.0", lifespan=lifespan)


@app.exception_handler(RequestValidationError)
async def invalid_request(request: Request, exc: RequestValidationError) -> JSONResponse:
    # FastAPI's default includes submitted input, including account passwords.
    return JSONResponse(
        status_code=422,
        content={
            "detail": [
                {"loc": list(error["loc"]), "msg": error["msg"], "type": error["type"]}
                for error in exc.errors()
            ]
        },
    )


@app.middleware("http")
async def browser_security(request: Request, call_next):
    if request.method in {"POST", "PATCH", "PUT", "DELETE"}:
        if request.headers.get("x-bizbrain-client") != "web":
            return JSONResponse(
                status_code=403, content={"detail": "Missing request protection header."}
            )
        length = request.headers.get("content-length", "0")
        if not length.isdigit() or int(length) > 16384:
            return JSONResponse(status_code=413, content={"detail": "Request is too large."})
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "same-origin"
    return response


@app.exception_handler(DatabaseConfigurationError)
@app.exception_handler(SQLAlchemyError)
@app.exception_handler(sqlite3.Error)
async def database_unavailable(request: Request, exc: Exception) -> JSONResponse:
    # Driver exceptions may contain connection details. Never echo or log them here.
    return JSONResponse(status_code=503, content={"detail": "Database unavailable"})


app.include_router(health.router)


def require_postgres() -> None:
    if get_settings().data_source != "postgres":
        raise HTTPException(409, "Use workspace/orders for the sample dataset.")


legacy_access = [Depends(require_user), Depends(require_postgres)]
app.include_router(businesses.router, dependencies=legacy_access)
app.include_router(orders.router, dependencies=legacy_access)
app.include_router(ai.router, dependencies=[Depends(reserve_ai)])
app.include_router(auth.router)
app.include_router(workspace.router)
