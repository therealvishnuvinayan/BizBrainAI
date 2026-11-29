"""Explicit, bounded live acceptance check using disposable accounts and sample data."""

import argparse
import json
import os
import secrets
from tempfile import TemporaryDirectory

from fastapi.testclient import TestClient

from bizbrain_api.config import get_settings
from bizbrain_api.main import app


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", action="store_true", help="Allow one billable AI investigation")
    if not parser.parse_args().live:
        parser.error("Pass --live to allow one real model workflow over fictional records.")
    with TemporaryDirectory(prefix="bizbrain-live-") as directory:
        os.environ["APP_DATA_DIR"] = directory
        os.environ["DATA_SOURCE"] = "sample"
        os.environ["COOKIE_SECURE"] = "false"
        get_settings.cache_clear()
        settings = get_settings()
        if not settings.openai_api_key or not settings.openai_api_key.get_secret_value().strip():
            print("Configure the backend OPENAI_API_KEY before running live verification.")
            return 2
        with TestClient(app, headers={"X-BizBrain-Client": "web"}) as client:
            registration = client.post(
                "/api/v1/auth/register",
                json={
                    "email": "verification@example.com",
                    "name": "Verification",
                    "password": secrets.token_urlsafe(24),
                },
            )
            if registration.status_code != 201:
                print("Account creation failed.")
                return 1
            response = client.post(
                "/api/v1/workspace/investigations",
                json={
                    "question": "Why is order #4821 delayed? Cite the source records.",
                },
            )
            if response.status_code != 201:
                print(f"Investigation HTTP status: {response.status_code}")
                return 1
            item = response.json()
            result = item["result"]
            persisted = client.get(f"/api/v1/workspace/investigations/{item['id']}").json() == item
            print(
                json.dumps(
                    {
                        "account_created": True,
                        "saved_and_retrieved": persisted,
                        "data_source": "disposable fictional SQLite dataset",
                        "status": result["status"],
                        "answer": result["answer"],
                        "tools": [t["tool"] for t in result["tool_activity"]],
                        "evidence_count": len(result["evidence"]),
                        "usage": result["usage"],
                    },
                    indent=2,
                )
            )
            return (
                0
                if (
                    persisted
                    and result["status"] == "answered"
                    and any(e["tool"] == "get_order_evidence" for e in result["evidence"])
                )
                else 1
            )


if __name__ == "__main__":
    raise SystemExit(main())
