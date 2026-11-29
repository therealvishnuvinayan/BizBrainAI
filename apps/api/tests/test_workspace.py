import json
import time

import pytest
from ai_helpers import call, model_response
from fastapi.testclient import TestClient

from bizbrain_api.ai.schemas import AskResponse
from bizbrain_api.auth import COOKIE, digest
from bizbrain_api.config import get_settings
from bizbrain_api.main import app
from bizbrain_api.routers import workspace
from bizbrain_api.store import connect

PASSWORD = "a-long-test-password-123"


@pytest.fixture
def browser(monkeypatch):
    monkeypatch.setenv("DATA_SOURCE", "sample")
    get_settings.cache_clear()
    app.dependency_overrides.clear()
    with TestClient(app, headers={"X-BizBrain-Client": "web"}) as client:
        yield client


def register(client, email="alex@example.com"):
    return client.post(
        "/api/v1/auth/register", json={"email": email, "name": "Alex", "password": PASSWORD}
    )


def test_account_password_storage_session_rotation_and_logout(browser):
    response = register(browser)
    assert response.status_code == 201
    assert "password" not in response.text
    cookie = response.headers["set-cookie"]
    assert "HttpOnly" in cookie and "SameSite=lax" in cookie
    token = browser.cookies.get(COOKIE)
    with connect() as db:
        stored = db.execute("SELECT password_hash FROM users").fetchone()[0]
        assert stored.startswith("scrypt$") and PASSWORD not in stored
        assert db.execute("SELECT token_hash FROM sessions").fetchone()[0] == digest(token)
    assert browser.get("/api/v1/auth/me").json()["name"] == "Alex"
    response = browser.post(
        "/api/v1/auth/login", json={"email": "ALEX@example.com", "password": PASSWORD}
    )
    assert response.status_code == 200
    assert browser.cookies.get(COOKIE) != token
    assert (
        browser.get("/api/v1/auth/me", headers={"Cookie": f"{COOKIE}={token}"}).status_code == 401
    )
    assert browser.post("/api/v1/auth/logout").status_code == 204
    assert browser.get("/api/v1/auth/me").status_code == 401


def test_invalid_credentials_duplicates_and_request_protection(browser):
    assert (
        browser.post(
            "/api/v1/auth/register", json={"name": "Alex", "email": "x", "password": "short"}
        ).status_code
        == 422
    )
    assert register(browser).status_code == 201
    assert register(browser).status_code == 409
    assert (
        browser.post(
            "/api/v1/auth/login", json={"email": "alex@example.com", "password": "wrong"}
        ).status_code
        == 401
    )
    browser.cookies.clear()
    assert browser.get("/api/v1/workspace").status_code == 401
    assert browser.post("/api/v1/ai/ask", json={"question": "How many?"}).status_code == 401
    assert (
        browser.post("/api/v1/auth/login", headers={"X-BizBrain-Client": ""}, json={}).status_code
        == 403
    )


def test_expired_session_is_rejected(browser):
    register(browser)
    with connect() as db:
        db.execute("UPDATE sessions SET expires_at=?", (int(time.time()) - 1,))
    assert browser.get("/api/v1/auth/me").status_code == 401


def test_password_change_revokes_other_sessions_and_old_password(browser):
    register(browser)
    old_token = browser.cookies.get(COOKIE)
    new_password = "a-different-long-password"
    assert (
        browser.post(
            "/api/v1/auth/password",
            json={"current_password": "wrong", "new_password": new_password},
        ).status_code
        == 400
    )
    response = browser.post(
        "/api/v1/auth/password", json={"current_password": PASSWORD, "new_password": new_password}
    )
    assert response.status_code == 204
    assert browser.get("/api/v1/auth/me").status_code == 200
    assert (
        browser.get("/api/v1/auth/me", headers={"Cookie": f"{COOKIE}={old_token}"}).status_code
        == 401
    )
    assert (
        browser.post(
            "/api/v1/auth/login", json={"email": "alex@example.com", "password": PASSWORD}
        ).status_code
        == 401
    )
    assert (
        browser.post(
            "/api/v1/auth/login", json={"email": "alex@example.com", "password": new_password}
        ).status_code
        == 200
    )


def test_real_sample_database_and_graph_answer_are_saved(browser, fake_model):
    register(browser)
    fake_model(
        [
            model_response(
                call(
                    "get_order_evidence",
                    json.dumps({"business_slug": "summit-outdoor", "external_order_id": "4821"}),
                )
            ),
            model_response(
                answer="Order 4821 is held because allocation of ST-200 failed (ALLOC-882), "
                "stock is unavailable (INV-ST200), and partial shipments are disabled (FUL-4821)."
            ),
        ]
    )
    result = browser.post(
        "/api/v1/workspace/investigations",
        json={"question": "Why is order 4821 late for summit-outdoor?"},
    )
    assert result.status_code == 201
    item = result.json()
    assert item["result"]["status"] == "answered"
    assert item["result"]["evidence"][0]["result"]["records"][1]["record_id"] == "ALLOC-882"
    assert browser.get(f"/api/v1/workspace/investigations/{item['id']}").json() == item
    overview = browser.get("/api/v1/workspace").json()
    assert overview["metrics"]["orders"] == 8
    assert overview["metrics"]["needs_attention"] == 2
    assert overview["remaining_questions"] == 19
    assert overview["recent"][0]["id"] == item["id"]
    assert len(browser.get("/api/v1/workspace/orders?search=4821").json()) == 1
    assert browser.get("/api/v1/workspace/orders/9999").status_code == 404


def test_history_is_private_and_bookmarks_and_deletion_persist(browser, monkeypatch):
    monkeypatch.setattr(
        workspace, "ask_question", lambda _: AskResponse(answer="Eight orders.", status="answered")
    )
    register(browser)
    item = browser.post(
        "/api/v1/workspace/investigations", json={"question": "How many orders?"}
    ).json()
    path = f"/api/v1/workspace/investigations/{item['id']}"
    assert browser.patch(path, json={"bookmarked": True}).json()["bookmarked"]
    owner_token = browser.cookies.get(COOKIE)
    register(browser, "other@example.com")
    assert browser.get(path).status_code == 404
    assert browser.patch(path, json={"bookmarked": False}).status_code == 404
    assert browser.delete(path).status_code == 404
    assert browser.get("/api/v1/workspace/investigations").json()["items"] == []
    # Register rotates an existing session. Log back in as the original account.
    assert (
        browser.get("/api/v1/auth/me", headers={"Cookie": f"{COOKIE}={owner_token}"}).status_code
        == 401
    )
    browser.post("/api/v1/auth/login", json={"email": "alex@example.com", "password": PASSWORD})
    assert browser.get(path).json()["bookmarked"]
    assert browser.delete(path).status_code == 204
    assert browser.get(path).status_code == 404


def test_ai_budget_applies_to_both_endpoints_and_survives_sessions(browser, monkeypatch):
    monkeypatch.setenv("AI_USER_DAILY_LIMIT", "1")
    get_settings.cache_clear()
    monkeypatch.setattr(
        workspace, "ask_question", lambda _: AskResponse(answer="Unavailable", status="unavailable")
    )
    register(browser)
    assert (
        browser.post("/api/v1/workspace/investigations", json={"question": "Count"}).status_code
        == 201
    )
    assert (
        browser.post("/api/v1/workspace/investigations", json={"question": "Count"}).status_code
        == 429
    )
    assert browser.post("/api/v1/ai/ask", json={"question": "Count"}).status_code == 429
    assert browser.get("/api/v1/workspace").json()["remaining_questions"] == 0


def test_missing_model_is_honest_and_saved(browser, monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "")
    get_settings.cache_clear()
    register(browser)
    assert browser.get("/api/v1/workspace").json()["ai_available"] is False
    result = browser.post("/api/v1/workspace/investigations", json={"question": "Count"}).json()
    assert result["result"]["status"] == "unavailable"
    assert result["result"]["evidence"] == []


def test_model_exception_is_sanitized_and_saved(browser, monkeypatch):
    def broken(_):
        raise RuntimeError("secret-provider-key")

    monkeypatch.setattr(workspace, "ask_question", broken)
    register(browser)
    result = browser.post("/api/v1/workspace/investigations", json={"question": "Count"})
    assert result.json()["result"]["status"] == "error"
    assert "secret-provider" not in result.text


def test_sample_dispatch_never_opens_postgres(browser, fake_model, db_session):
    from bizbrain_api.ai import tools

    activity, result = tools.execute_tool("count_orders", "{}", "real-count")
    assert activity.executed and result.count == 8
    db_session.execute.assert_not_called()
    _, missing = tools.execute_tool(
        "get_order_evidence",
        '{"business_slug":"summit-outdoor","external_order_id":"missing"}',
        "missing",
    )
    assert missing.missing == "order"


def test_login_throttle_and_profile_validation(browser):
    register(browser)
    for _ in range(10):
        assert (
            browser.post(
                "/api/v1/auth/login", json={"email": "alex@example.com", "password": "wrong"}
            ).status_code
            == 401
        )
    assert (
        browser.post(
            "/api/v1/auth/login", json={"email": "alex@example.com", "password": PASSWORD}
        ).status_code
        == 429
    )
    assert browser.patch("/api/v1/auth/profile", json={"name": "   "}).status_code == 422
    assert (
        browser.patch("/api/v1/auth/profile", json={"name": "Alex Updated"}).json()["name"]
        == "Alex Updated"
    )


def test_validation_never_echoes_password_and_sample_readiness_avoids_postgres(browser):
    response = browser.post(
        "/api/v1/auth/register",
        json={
            "name": "Test",
            "email": "test@example.com",
            "password": "secret-123",
        },
    )
    assert response.status_code == 422
    assert "secret-123" not in response.text
    assert all("input" not in error for error in response.json()["detail"])
    assert browser.get("/ready").status_code == 200
    register(browser)
    assert browser.get("/api/v1/orders").status_code == 409
