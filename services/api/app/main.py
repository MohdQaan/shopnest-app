from contextlib import asynccontextmanager
from datetime import datetime
import logging
import os
from typing import Annotated

from fastapi import FastAPI, HTTPException, status
from fastapi.responses import JSONResponse
import psycopg
from psycopg.conninfo import make_conninfo
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool
from pydantic import BaseModel, StringConstraints

logger = logging.getLogger(__name__)

REQUIRED_DB_ENV_VARS = ("DB_HOST", "DB_NAME", "DB_USER", "DB_PASSWORD")


class ItemCreate(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class ItemOut(BaseModel):
    id: int
    name: str
    created_at: datetime


def _load_db_conninfo() -> str:
    missing = [var for var in REQUIRED_DB_ENV_VARS if not os.environ.get(var)]
    if missing:
        raise RuntimeError(
            f"Missing required database environment variable(s): {', '.join(missing)}"
        )

    raw_port = os.environ.get("DB_PORT", "5432")
    try:
        db_port = int(raw_port)
        if not (1 <= db_port <= 65535):
            raise ValueError
    except ValueError as exc:
        raise RuntimeError("Invalid DB_PORT: must be an integer between 1 and 65535") from exc

    return make_conninfo(
        host=os.environ["DB_HOST"],
        port=db_port,
        dbname=os.environ["DB_NAME"],
        user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
    )


@asynccontextmanager
async def lifespan(application: FastAPI):
    conninfo = _load_db_conninfo()
    pool = ConnectionPool(conninfo=conninfo, min_size=1, max_size=5, open=False)
    try:
        pool.open(wait=True, timeout=10.0)
        with pool.connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    CREATE TABLE IF NOT EXISTS items (
                        id SERIAL PRIMARY KEY,
                        name TEXT NOT NULL,
                        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                    )
                    """
                )
            conn.commit()
        application.state.db_pool = pool
        yield
    finally:
        application.state.db_pool = None
        pool.close()


app = FastAPI(title="ShopNest Items API", lifespan=lifespan)


def _get_pool() -> ConnectionPool:
    pool: ConnectionPool | None = getattr(app.state, "db_pool", None)
    if pool is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database pool is not initialized",
        )
    return pool


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/readyz")
def readyz() -> JSONResponse:
    pool: ConnectionPool | None = getattr(app.state, "db_pool", None)
    if pool is None:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "unavailable"},
        )
    try:
        with pool.connection(timeout=2.0) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
                cur.fetchone()
        return JSONResponse(status_code=status.HTTP_200_OK, content={"status": "ready"})
    except Exception:
        logger.warning("Readiness check failed")
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "unavailable"},
        )


@app.get("/api/items", response_model=list[ItemOut])
def list_items() -> list[dict]:
    pool = _get_pool()
    try:
        with pool.connection() as conn:
            with conn.cursor(row_factory=dict_row) as cur:
                cur.execute(
                    "SELECT id, name, created_at FROM items ORDER BY id DESC"
                )
                return cur.fetchall()
    except psycopg.Error as exc:
        logger.error("Failed to fetch items")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database query failed",
        ) from exc


@app.post("/api/items", response_model=ItemOut, status_code=status.HTTP_201_CREATED)
def create_item(payload: ItemCreate) -> dict:
    pool = _get_pool()
    try:
        with pool.connection() as conn:
            with conn.cursor(row_factory=dict_row) as cur:
                cur.execute(
                    "INSERT INTO items (name) VALUES (%s) RETURNING id, name, created_at",
                    (payload.name,),
                )
                row = cur.fetchone()
            conn.commit()
            return row
    except psycopg.Error as exc:
        logger.error("Failed to insert item")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Database insert failed",
        ) from exc
