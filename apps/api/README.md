# BizBrain AI Python API

FastAPI accounts, private investigation history, a reproducible fictional business database, and a bounded OpenAI Responses workflow orchestrated by LangGraph.

## Setup

Python 3.12 is the tested runtime. From the repository root:

```sh
python3.12 -m venv apps/api/.venv
apps/api/.venv/bin/python -m pip install -r apps/api/requirements.lock
apps/api/.venv/bin/python -m pip install --no-deps -e apps/api
```

For an existing uv-created environment without pip, use `uv pip install --python apps/api/.venv/bin/python -r apps/api/requirements.lock` followed by `uv pip install --python apps/api/.venv/bin/python --no-deps -e apps/api`.

Preserve an existing `apps/api/.env`; otherwise copy `.env.example`. Then start both services with `npm run dev:full`, or start Python alone:

```sh
cd apps/api
.venv/bin/python -m uvicorn bizbrain_api.main:app --host 127.0.0.1 --port 8000
```

`/docs` has the generated API reference. `/health` is process liveness. `/ready` checks the selected storage mode. Neither requires a login. All account/workspace responses are marked `no-store`.

## Configuration

| Variable                | Default / behavior                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| `DATA_SOURCE`           | `sample`; uses fictional SQLite records and never contacts `DATABASE_URL`                                    |
| `APP_DATA_DIR`          | `apps/api/.data`; must be persistent and writable                                                            |
| `OPENAI_API_KEY`        | Backend-only secret. Without it, AI reports unavailable; accounts still work                                 |
| `OPENAI_MODEL`          | `gpt-6-luna`; must support Responses function calls, structured output, and the configured reasoning options |
| `COOKIE_SECURE`         | `false` for local HTTP; set `true` for HTTPS deployments                                                     |
| `AI_USER_DAILY_LIMIT`   | 20 AI attempts per user in a rolling 24-hour period                                                          |
| `AI_GLOBAL_DAILY_LIMIT` | 100 AI attempts across the site in a rolling 24-hour period                                                  |
| `DATABASE_URL`          | Used only in explicitly selected `postgres` mode                                                             |

Settings load the backend `.env` independent of the working directory. Process environment variables take precedence. Questions and selected fictional tool results are sent to the configured OpenAI model. `store=False` is set, but this is not a claim that every provider retention policy is disabled. Application history is persisted locally for the signed-in user.

## Accounts and storage

Passwords use salted scrypt with `N=32768`, `r=8`, `p=3`; raw passwords are never stored or returned. Random opaque session tokens live in HttpOnly, SameSite=Lax cookies, while the database stores only token hashes. Sessions expire after seven days. Login rotates the previous browser session; logout revokes it. Password changes revoke all existing sessions and create a replacement for the current browser. Login throttling and AI budgets are reserved atomically in SQLite transactions.

`workspace.sqlite3` contains accounts, sessions, investigations, and request budgets. `sample.sqlite3` contains eight fictional orders and their source records. Sample initialization is idempotent. Model tools open it read-only with SQLite query-only mode; they cannot mutate the records. The two files are ignored by Git. Each request uses its own short-lived connection.

All mutations require `X-BizBrain-Client: web`; the Next.js proxy additionally checks the request origin and only forwards allowlisted paths. No cross-origin API access is enabled. Validation errors omit submitted inputs so password values are not reflected. Investigation reads, bookmarks, and deletes include the authenticated user ID in the SQL predicate.

Email is a sign-in identifier. This release has no email delivery, email verification, forgotten-password recovery, or social identity providers. The shared fictional business dataset is not a real multi-tenant business-data system.

## API routes

| Method / path                                    | Behavior                                                                      |
| ------------------------------------------------ | ----------------------------------------------------------------------------- |
| `POST /api/v1/auth/register`                     | Name, email, and a password of 12–128 characters; creates account/session     |
| `POST /api/v1/auth/login`                        | Email/password; creates a fresh session                                       |
| `GET /api/v1/auth/me`                            | Current account; 401 without a valid session                                  |
| `POST /api/v1/auth/logout`                       | Revokes current session and clears its cookie                                 |
| `PATCH /api/v1/auth/profile`                     | Updates current user's display name                                           |
| `POST /api/v1/auth/password`                     | Current/new password; changes hash and revokes old sessions                   |
| `GET /api/v1/workspace`                          | Actual sample metrics, AI availability, remaining user budget, recent history |
| `GET /api/v1/workspace/orders`                   | Eight sample orders; optional bounded `search`                                |
| `GET /api/v1/workspace/orders/{id}`              | Sample external ID lookup, including source records                           |
| `POST /api/v1/workspace/investigations`          | Validated question; runs AI and persists the outcome                          |
| `GET /api/v1/workspace/investigations`           | Private history; `limit` 1–100 and `offset` pagination                        |
| `GET /api/v1/workspace/investigations/{uuid}`    | Private saved question/result                                                 |
| `PATCH /api/v1/workspace/investigations/{uuid}`  | Sets `bookmarked`                                                             |
| `DELETE /api/v1/workspace/investigations/{uuid}` | Removes the current user's saved investigation                                |
| `POST /api/v1/ai/ask`                            | Authenticated, budgeted raw answer contract without saving history            |

Workspace routes require `sample` mode. The raw AI endpoint returns the existing `AskResponse`: answer, status, tool activity, evidence, limitations, and usage. Saved investigations wrap that response with an ID, question, creation timestamp, bookmark, and state. A successful HTTP 201 means the investigation outcome was saved; inspect `result.status` to determine whether the AI answered. A model error remains an honest saved failure, not a generated success.

Missing records/accounts return 404/401 as applicable; malformed inputs return sanitized 422 errors; request budgets return 429. Raw AI provider/configuration failures use 503, timeout uses 504, and invalid/incomplete model output uses 502. A saved investigation without a completed response becomes `interrupted` after three minutes. A disconnected browser can retrieve the result from history after the server finishes.

## AI tools and graph

| Tool                                                         | Evidence                                                                                         |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| `list_businesses(limit)`                                     | Known business names/slugs; required integer limit 1–100                                         |
| `count_orders()`                                             | Database order count, not a bounded-list estimate                                                |
| `get_order_by_external_id(business_slug, external_order_id)` | Order status/timestamps or typed missing-record result                                           |
| `get_order_evidence(business_slug, external_order_id)`       | Sample order plus allocation, stock, shipping, or address records; available only in sample mode |

The stateless graph has four nodes: initialize, model, tools, and validate. It preserves Responses continuation items and matching `call_id` values, validates strict tool arguments, collects evidence itself, and checks that model citations refer to executed successful/not-found results. It does not expose arbitrary SQL, code execution, or HTTP requests to the model.

Budgets: three model rounds, five executed tools, 2,048 output tokens per model call, a 20-second SDK network timeout, and zero automatic retries. PostgreSQL tools retain their five-second statement timeout. Limits apply per operation, not a strict request-wide deadline. The frontend proxy allows 115 seconds for the backend response. Provenance checks do not prove the semantic truth of every sentence.

## Verification

```sh
cd apps/api
.venv/bin/ruff check .
.venv/bin/ruff format --check .
.venv/bin/python -m pytest
.venv/bin/python -m bizbrain_api.ai.graph
```

Tests block real socket/HTTP/PostgreSQL access. The account tests use disposable real SQLite stores; graph tests exercise the actual scheduler. `tests/browser_app.py` is an explicitly launched browser-test fixture that substitutes model responses while retaining HTTP, auth, storage, and graph behavior. It is never imported by production.

Two live API acceptance checks succeeded on 29 November 2026 using a disposable account and fictional data. The real model selected `get_order_evidence` and explained order 4821's stock-related delay with citations to ALLOC-882, INV-ST200, and FUL-4821. The answer was accepted, saved, and retrieved. The final natural-language request used 2,236 input + 232 output = 2,468 tokens. Both successful checks used 4,825 reported tokens in total.

Explicitly opt into repeating that bounded, billable workflow:

```sh
.venv/bin/python -m bizbrain_api.verify_portfolio --live
```

## Retained PostgreSQL learning backend

The original SQLAlchemy models and Alembic migration remain unchanged: businesses, orders, and order items. Select `DATA_SOURCE=postgres` only for an intended private development database. Configuration currently requires `neondb` and TLS. The legacy `/api/v1/businesses` and `/api/v1/orders` routes require a session and PostgreSQL mode; they are blocked in sample mode. Portfolio workspace routes are disabled in PostgreSQL mode. The legacy tools do not provide real-business tenant isolation.

No schema migration is needed for sample mode. To inspect the legacy migration without a database connection, use `alembic upgrade head --sql`. Do not apply it blindly to existing tables. The application does not insert demo records into Neon.
