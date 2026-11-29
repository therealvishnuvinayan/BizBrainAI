"""Reproducible fictional records in a separate SQLite database; SELECT-only tools."""

import json
import sqlite3
from functools import lru_cache
from pathlib import Path

from bizbrain_api.config import get_settings

SLUG = "summit-outdoor"
SNAPSHOT = "2026-11-24T10:24:00Z"
NAME = "Summit Outdoor Co."


def record(record_id: str, source: str, summary: str, **fields: str | int) -> dict:
    return {"record_id": record_id, "source": source, "summary": summary, "fields": fields}


def fixture_orders() -> list[dict]:
    rows = [
        ("4821", "awaiting_stock", "Ridgeway Outdoors", 42800, "2026-11-22T23:59:00Z"),
        ("4822", "address_review", "Cedar Trail Supply", 18600, "2026-11-23T23:59:00Z"),
        ("4823", "fulfilled", "North Peak Guides", 61200, "2026-11-21T23:59:00Z"),
        ("4824", "fulfilled", "Riverbend Camp", 25400, "2026-11-22T23:59:00Z"),
        ("4825", "processing", "Alpine Explorers", 32900, "2026-11-25T23:59:00Z"),
        ("4826", "fulfilled", "Wildwood Collective", 47800, "2026-11-23T23:59:00Z"),
        ("4827", "processing", "Coast & Canyon", 15900, "2026-11-26T23:59:00Z"),
        ("4828", "cancelled", "Pine Ridge Club", 9800, "2026-11-24T23:59:00Z"),
    ]
    orders = []
    for order_id, status, customer, value, promised in rows:
        sources = [
            record(
                f"ORD-{order_id}",
                "Sample order ledger",
                f"Order #{order_id} is {status.replace('_', ' ')}.",
                order_id=order_id,
                customer=customer,
                status=status,
                currency="USD",
                order_value_cents=value,
                promised_dispatch_at=promised,
            )
        ]
        if order_id == "4821":
            sources.extend(
                [
                    record(
                        "ALLOC-882",
                        "Sample allocation log",
                        "ST-200 allocation failed: insufficient stock.",
                        sku="ST-200",
                        requested_quantity=1,
                        allocated_quantity=0,
                        reason="INSUFFICIENT_STOCK",
                        occurred_at="2026-11-18T09:17:00Z",
                    ),
                    record(
                        "INV-ST200",
                        "Sample inventory snapshot",
                        "Summit 2P Tent is out of stock.",
                        sku="ST-200",
                        on_hand=0,
                        available=0,
                        backordered=12,
                        incoming_quantity=12,
                        expected_arrival="2026-11-25",
                        purchase_order="PO-1092",
                    ),
                    record(
                        "FUL-4821",
                        "Sample fulfillment log",
                        "Shipment held pending stock; partial shipments disabled.",
                        order_id=order_id,
                        status="awaiting_stock",
                        partial_shipments="not permitted",
                        shipment_created="false",
                        checked_at=SNAPSHOT,
                    ),
                ]
            )
        elif order_id == "4822":
            sources.append(
                record(
                    "ADDR-4822",
                    "Sample fulfillment log",
                    "Dispatch blocked by an incomplete delivery address.",
                    order_id=order_id,
                    reason="MISSING_POSTAL_CODE",
                    inventory_allocated="true",
                    customer_contacted_at="2026-11-23T09:00:00Z",
                    status="awaiting_customer_response",
                )
            )
        elif status == "fulfilled":
            sources.append(
                record(
                    f"SHIP-{order_id}",
                    "Sample shipping log",
                    "Order dispatched before its promised date.",
                    order_id=order_id,
                    dispatched_at=promised.replace("23:59:00", "10:30:00"),
                    status="dispatched",
                )
            )
        orders.append(
            {
                "external_order_id": order_id,
                "status": status,
                "customer": customer,
                "value_cents": value,
                "created_at": "2026-11-17T10:24:00Z",
                "promised_dispatch_at": promised,
                "records": sources,
            }
        )
    return orders


@lru_cache(maxsize=16)
def prepare(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    with sqlite3.connect(path, timeout=10) as db:
        db.execute(
            "CREATE TABLE IF NOT EXISTS sample_orders (id TEXT PRIMARY KEY, payload TEXT NOT NULL)"
        )
        db.executemany(
            "INSERT OR IGNORE INTO sample_orders VALUES (?, ?)",
            [(row["external_order_id"], json.dumps(row)) for row in fixture_orders()],
        )
    path.chmod(0o600)


def orders() -> list[dict]:
    path = get_settings().app_data_dir.resolve() / "sample.sqlite3"
    prepare(path)
    db = sqlite3.connect(path.as_uri() + "?mode=ro", uri=True, timeout=5)
    try:
        db.execute("PRAGMA query_only=ON")
        return [
            json.loads(row[0])
            for row in db.execute("SELECT payload FROM sample_orders ORDER BY id")
        ]
    finally:
        db.close()


def order(order_id: str) -> dict | None:
    return next((row for row in orders() if row["external_order_id"] == order_id), None)


def run_tool(name: str, arguments: dict):
    from bizbrain_api.ai.schemas import (
        BusinessesResult,
        BusinessSummary,
        CountOrdersResult,
        OrderEvidenceResult,
        OrderFoundResult,
        OrderNotFoundResult,
        OrderSummary,
    )

    if name == "list_businesses":
        return BusinessesResult(
            businesses=[BusinessSummary(name=NAME, slug=SLUG)],
            limit=arguments["limit"],
            has_more=False,
        )
    if name == "count_orders":
        return CountOrdersResult(count=len(orders()))
    if arguments["business_slug"] != SLUG:
        return OrderNotFoundResult(missing="business", **arguments)
    row = order(arguments["external_order_id"])
    if row is None:
        return OrderNotFoundResult(missing="order", **arguments)
    summary = OrderSummary.model_validate(row)
    if name == "get_order_evidence":
        return OrderEvidenceResult(
            business_slug=SLUG, order=summary, records=row["records"], snapshot_at=SNAPSHOT
        )
    return OrderFoundResult(business_slug=SLUG, order=summary)
