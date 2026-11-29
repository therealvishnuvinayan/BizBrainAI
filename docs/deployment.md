# Deploying BizBrain AI

The complete release has two services: Next.js and Python/FastAPI. The existing Vercel frontend alone does not provide accounts or live investigations.

## Local production with Docker

Docker and Docker Compose are required. From the repository root:

```sh
docker compose --env-file apps/api/.env up --build
```

Open http://localhost:3000. Compose forwards only the web service to loopback; Python remains on its private Docker network. A named volume stores accounts, sessions, investigations, and fictional sample records. Do not use `docker compose down -v` unless you intend to remove that data.

If no backend `.env` exists, copy the template first. The model key is supplied to the API container only. `DATABASE_URL` is deliberately not passed. Docker packaging is supplied, but a Docker daemon was not available in the development environment to validate the image builds.

## Existing Vercel frontend + persistent Python server

1. Deploy `apps/api/Dockerfile` using the repository root as its build context. Mount a persistent volume at `/data`, owned by the container's `app` user. Run a single service instance. Its health check is `/ready`.
2. Configure `DATA_SOURCE=sample`, `APP_DATA_DIR=/data`, `OPENAI_API_KEY`, and `OPENAI_MODEL` on the Python service. Set `COOKIE_SECURE=true` for HTTPS. Keep API secrets out of source control and frontend variables.
3. Keep `AI_USER_DAILY_LIMIT=20` and `AI_GLOBAL_DAILY_LIMIT=100`, or choose smaller values for a public portfolio. These are durable rolling 24-hour limits shared across API endpoints. They limit requests, not an exact monetary amount.
4. On Vercel, set server-only `BIZBRAIN_API_URL` to the HTTPS Python-service origin and `APP_ORIGIN` to the exact public frontend origin, with no trailing slash. Do not prefix either with `NEXT_PUBLIC_`.
5. Deploy the frontend with `npm ci` and `npm run build`. Requests use the frontend's `/api` proxy; browsers do not call the Python origin directly. Allow up to 120 seconds for the investigation proxy on a hosting plan that supports it.
6. Create a test account, run an order question, inspect the source records, reload its saved investigation, and sign out. Verify that opening its URL without a session redirects to login.

Public deployments should use HTTPS. A reverse proxy should enforce a small request-body limit (16 KB is sufficient), TLS, and connection/request rate limits. The application also applies origin/custom-header checks, cookie protections, scrypt password hashes, persistent login throttling, and AI budgets.

If the Python host has no persistent disk, do not deploy the SQLite backend there: accounts/history would be lost on redeploy. Use a persistent host or migrate the workspace store to a managed database first. Back up the workspace database with SQLite's backup API; it can contain private questions, answers, emails, and password hashes. Never publish the data directory.

## Optional legacy PostgreSQL code

The original PostgreSQL models, migration, and three read-only tools remain for learning. Selecting `DATA_SOURCE=postgres` enables the authenticated legacy API and disables the portfolio workspace endpoints. It requires the existing TLS configuration for `neondb`. It does not provide tenant isolation for real business data and should remain a private development service. Default portfolio mode does not contact PostgreSQL, including its readiness check.

## Release status

The source includes application code, deployment definitions, and CI. Publishing requires deploying both services and configuring their runtime environment. No hosted deployment or change to the existing Vercel site is implied by local build/test success.
