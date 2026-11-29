# BizBrain AI

**An AI business-investigation workspace with real login, Python tool execution, and inspectable evidence.**

Ask why a fictional order is delayed, see the database records behind the answer, and save the investigation to your private account. Built as an Applied AI engineering portfolio project with **Next.js, TypeScript, Python, FastAPI, OpenAI Responses, and LangGraph**.

[Existing guided demo](https://bizbrainai.vercel.app) · [Backend reference](apps/api/README.md) · [Deployment guide](docs/deployment.md)

The existing hosted URL may still serve the previous frontend-only release until this version and its Python service are deployed. The complete application runs locally using the instructions below.

![Authenticated workspace](docs/images/workspace.png)

[View the investigation screen from the offline browser test](docs/images/answer.png).

## What works

- **Accounts:** registration, email/password login, logout, profile edits, password changes, expiring server-side sessions, and revocation of other sessions after a password change.
- **Private workspace:** database-backed metrics and searchable order/source records from a reproducible fictional dataset.
- **Real AI investigations:** the model chooses bounded Python tools; the server queries records, validates citations, and returns an answer with inspectable evidence and tool activity.
- **Saved investigations:** per-account history, bookmarks, JSON export, deletion, pagination, and recovery of completed results after navigating away.
- **Usable failure states:** unavailable AI, missing records, unsupported questions, rate limits, invalid credentials, expired sessions, and interrupted requests.
- **Guided demo:** the original visual dashboard remains available at `/demo/overview` without an account. Its answers and connectors remain explicitly simulated.

## Quick start

Requirements: Node.js 22 and Python 3.12. Use npm; `package-lock.json` is the frontend dependency lock.

```sh
npm ci
python3.12 -m venv apps/api/.venv
apps/api/.venv/bin/python -m pip install -r apps/api/requirements.lock
apps/api/.venv/bin/python -m pip install --no-deps -e apps/api
```

If the existing environment was created with uv and has no pip, use:

```sh
uv pip install --python apps/api/.venv/bin/python -r apps/api/requirements.lock
uv pip install --python apps/api/.venv/bin/python --no-deps -e apps/api
```

Create `apps/api/.env` from `.env.example` **only if it does not already exist**. Set `OPENAI_API_KEY` and an available Responses-compatible `OPENAI_MODEL`. Credentials stay in Python; they never go to the browser. The existing model configuration is preserved.

```sh
npm run dev:full
```

Open **http://127.0.0.1:3000**, create an account, and ask:

> Why is order #4821 delayed?

Other examples: “Why is order #4822 held?” and “How many orders are in the database?”

The launcher starts Next.js and FastAPI together. It explicitly selects `DATA_SOURCE=sample`. Accounts and history persist in `apps/api/.data/workspace.sqlite3`; fictional business records live separately in `sample.sqlite3`. They are initialized automatically and ignored by Git. **No Neon database is seeded or modified.** No database service is required.

Without an API key, login, source browsing, history, and the guided demo work. The app reports AI as unavailable; it never substitutes a canned answer for a live investigation.

## Architecture

```text
Browser
  → Next.js same-origin /api proxy (origin checks; no provider credentials)
  → FastAPI (session authentication; request budgets; account-owned history)
  → LangGraph: initialize → model ⇄ tools → validate
  → Read-only sample database tools → server-owned evidence
```

| Area                                                     | Implementation                                                    |
| -------------------------------------------------------- | ----------------------------------------------------------------- |
| `src/app/workspace`, `src/components/workspace`          | Authenticated Next.js workspace                                   |
| `src/app/api/[...path]/route.ts`                         | Allowlisted same-origin proxy and cookie forwarding               |
| `apps/api/bizbrain_api/auth.py`, `routers/auth.py`       | scrypt password hashes, hashed session tokens, account API        |
| `apps/api/bizbrain_api/store.py`, `routers/workspace.py` | SQLite persistence and ownership checks                           |
| `apps/api/bizbrain_api/sample.py`                        | Eight fictional orders and reproducible source evidence           |
| `apps/api/bizbrain_api/ai`                               | Bounded Responses protocol, graph, tools, and evidence validation |
| `apps/api/bizbrain_api/models.py`, `alembic`             | Retained optional PostgreSQL learning backend                     |

The sample snapshot is fixed at **24 November 2026**. The model can inspect order status, allocation failures, stock, and fulfillment/address evidence. It cannot contact customers or modify business records. The graph allows three model rounds and five executed tools per question. Session-authenticated AI calls share per-user and site-wide daily budgets.

## Verification

```sh
npm run lint
npm run typecheck
npm run build
npm run test:backend
npm run test:e2e
npm run test:visual
apps/api/.venv/bin/ruff check apps/api
apps/api/.venv/bin/ruff format --check apps/api
```

Backend tests block external network access and use disposable stores. Browser tests start a real Python server, exercise real accounts/storage/graph execution, and replace only the model with an offline fixture. They never use a paid model. The CI workflow runs these functional checks on pull requests. Visual baselines use installed Chrome and should be compared in a matching font/browser environment.

Verified on **29 November 2026**: 117 backend tests, 29 browser tests (one duplicate tablet check skipped), 9 visual comparisons, lint, TypeScript, and the production build. The dependency audit reported zero known vulnerabilities after updating Next.js to 16.4.6.

Two **live API acceptance checks passed on 29 November 2026**, including a natural-language question without a business identifier: disposable account creation → real OpenAI call → `get_order_evidence` → accepted answer citing ALLOC-882, INV-ST200, and FUL-4821 → saved and retrieved investigation. The final natural-language workflow used 2,468 reported tokens (4,825 across both successful checks). This verifies the Python/API path; browser automation uses the offline model fixture.

To explicitly repeat one bounded, billable live check over disposable fictional data:

```sh
cd apps/api
.venv/bin/python -m bizbrain_api.verify_portfolio --live
```

## Deployment and scope

Dockerfiles and Compose package the web and Python services with persistent storage. The [deployment guide](docs/deployment.md) also covers keeping the frontend on Vercel with a separately hosted Python service. A frontend-only deployment cannot run this complete application.

This is a portfolio MVP with shared **fictional** business data and private user histories. Email verification/recovery, social sign-in, live business connectors, production tenant isolation for real customer data, and persistent multi-turn AI conversations are outside this release. Evidence validation verifies provenance, not the semantic correctness of every sentence. SQLite deployment requires one persistent server volume; it is not intended for ephemeral serverless filesystems or independent replicas.

## Portfolio description

> Built a full-stack AI investigation workspace using Next.js, FastAPI, and LangGraph. Implemented session-based authentication, private investigation history, bounded LLM tool calling over a reproducible business dataset, and server-validated evidence citations, with offline integration tests and a verified live model workflow.
