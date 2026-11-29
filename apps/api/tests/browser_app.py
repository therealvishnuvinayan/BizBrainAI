"""Browser-test server only: real auth, SQLite, HTTP, graph; an offline model substitute.

Launched explicitly by Playwright with --app-dir tests. Never imported by production.
"""

import json
from unittest.mock import MagicMock

import httpx
from ai_helpers import call, model_response

from bizbrain_api.ai import service
from bizbrain_api.main import app  # noqa: F401


def no_external_http(*args, **kwargs):
    raise AssertionError("Browser tests must not contact an external model")


httpx.HTTPTransport.handle_request = no_external_http


def fixture_client():
    client = MagicMock()
    client.__enter__.return_value = client

    def respond(**kwargs):
        outputs = [item for item in kwargs["input"] if item.get("type") == "function_call_output"]
        if not outputs:
            question = kwargs["input"][0]["content"]
            if "how many" in question.lower():
                return model_response(call())
            return model_response(
                call(
                    "get_order_evidence",
                    json.dumps(
                        {
                            "business_slug": "summit-outdoor",
                            "external_order_id": "4821",
                        }
                    ),
                )
            )
        envelope = json.loads(outputs[-1]["output"])
        result = envelope["result"]
        answer = (
            f"There are {result['count']} stored orders."
            if result["kind"] == "order_count"
            else "Order #4821 is delayed because ST-200 allocation failed (ALLOC-882), "
            "inventory is unavailable (INV-ST200), and partial shipments are disabled (FUL-4821)."
        )
        return model_response(answer=answer, citations=(envelope["call_id"],))

    client.responses.create.side_effect = respond
    return client


service.create_client = fixture_client
