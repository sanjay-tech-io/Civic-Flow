# Running CivicFlow locally (no Docker)

This project runs as three plain processes on your machine: the Next.js frontend, the
Fastify backend API, and the FastAPI AI service - talking to a hosted Postgres (Neon).
Nothing here depends on Docker or Redis; the AI-verification/duplicate/severity pipeline
and refresh-token storage run in-process against Postgres.

## Prerequisites

- Node.js 20+, pnpm (`npm install -g pnpm` if you don't have it)
- Python 3.11+
- A Neon Postgres database (already provisioned - see "Database" below)

## One-time setup

### 1. Database (Neon)

`apps/backend/.env`, `services/ai/.env`, and `apps/frontend/.env.local` already point
`DATABASE_URL` at your Neon database, and the schema is fully applied (as of Phase 3 -
`RefreshToken`, `ReportStatusHistory`, `User.departmentId`/`isActive`/`RefreshToken.revokedAt`
are all live). If you're pointing this project at a **different**, fresh Postgres instance,
apply `apps/backend/prisma/schema.prisma` to it via `prisma db push` (fine for a brand-new
empty database) - the "no automated migrations against the live DB" rule from earlier phases
was specifically about not clobbering the shared Neon instance's existing data, not a
blanket rule against ever running migrations anywhere.

```bash
cd apps/backend
npx prisma generate   # regenerates the TS client from the schema, no DB connection needed
```

### 2. Install dependencies

This is a pnpm workspace - run install once from the repo root and it covers both
`apps/backend` and `apps/frontend`:

```bash
pnpm install
cd services/ai && python -m venv venv
# Windows:
./venv/Scripts/pip install -r requirements.txt
# macOS/Linux:
source venv/bin/activate && pip install -r requirements.txt
```

### 3. Seed reference data (optional but recommended)

Departments (Road Division, Water Works, etc.) and demo accounts are used by the routing
logic and for logging in without registering a new account first:

```bash
cd apps/backend
pnpm seed
```

## Starting everything (recommended order)

Neon is an always-on hosted service - nothing to start for that. Start the AI service
first since the backend's report/task pipeline calls it; the backend API and frontend can
start in either order relative to each other.

| # | Terminal | Directory | Command |
|---|---|---|---|
| 1 | AI service | `services/ai` | `./venv/Scripts/uvicorn main:app --reload --port 8001` (or `venv/bin/uvicorn ...` on macOS/Linux) |
| 2 | Backend API | `apps/backend` | `pnpm dev` |
| 3 | Frontend | `apps/frontend` | `pnpm dev` |

That's **3 terminal windows** running simultaneously - no separate worker process.
`AI_SERVICE_PORT=8001` in `apps/backend/.env` is just documentation - uvicorn's actual port
comes from the `--port` flag above, so if you change one, change both (and
`AI_SERVICE_URL`).

### Where does the AI pipeline run?

Inside the Fastify backend process, in-process. `modules/reports/reports.service.ts`'s
`createReport()` and `modules/tasks/tasks.service.ts`'s `completeTask()` both persist their
state change first, then call the pipeline (`modules/reports/ai-pipeline.service.ts`,
`modules/tasks/completion-pipeline.service.ts`) via `setImmediate` so the AI service calls
happen after the citizen/worker-facing HTTP response has already been sent. There is
nothing else to start for this to work - if you only start the API (`pnpm dev`), reports
still get verified/routed automatically.

## Running the test suites (no Docker required)

Both suites mock everything they'd otherwise need a real service for - neither one talks
to Neon or a running AI service.

```bash
# Backend: vitest run
cd apps/backend
pnpm test
```
`test/reportLifecycle.test.ts` mocks the Prisma client (an in-memory fake,
`test/fixtures/fakePrisma.ts`), the AI HTTP client, the in-process Socket.IO emitter, and
the notification service - it calls the pipeline's exported functions
(`runAiVerification`, `runDuplicateCheck`, `runCompletionValidation`, etc.) directly and
never opens a real network connection.

```bash
# AI service: pytest
cd services/ai
./venv/Scripts/pip install -r requirements-dev.txt   # adds pytest + httpx on top of requirements.txt
./venv/Scripts/python -m pytest tests/ -v
```
Each test mounts a single module's router on a bare FastAPI app with fake objects standing
in for `clip`/`yolo`/`tamper`/`mask`/`retriever` in `app.state` (see `tests/conftest.py`) -
none of the real torch/transformers/ultralytics models are loaded, and nothing connects to
Postgres.

## Environment variables reference

| Variable | Where it's used | Where to get it |
|---|---|---|
| `DATABASE_URL`, `DB_*` | backend, AI service | Neon console connection string |
| `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN` | backend | Any strong random string you generate yourself - refresh tokens are hashed and stored in the `RefreshToken` Postgres table, no Redis involved |
| `FRONTEND_URL` | backend (CORS + Socket.IO origin) | `http://localhost:3000` for local dev |
| `AI_SERVICE_URL` | backend | `http://localhost:8001` for local dev - must match the `--port` you run uvicorn with |
| `STORAGE_DRIVER` | backend | `local` (default) or `s3` - see `src/storage/`; `s3` isn't implemented yet, only stubbed |
| `NODE_ENV` | backend | `development` locally; `production` on a real deploy - controls whether error responses leak internal details |
| `FIREBASE_*` | backend | Firebase console → Project Settings → Service Accounts |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | backend | Google Cloud Console → OAuth credentials |
| `ORS_API_KEY`, `ORS_BASE_URL` | backend + frontend | OpenRouteService dashboard |
| `VITE_API_URL`, `VITE_SOCKET_URL`, `VITE_ORS_API_KEY`, `VITE_ORS_BASE_URL` | frontend only | Same values as above, prefixed for client-side use (Phase 7 migrated the frontend off Next.js to Vite, hence `VITE_*` not `NEXT_PUBLIC_*`) |

## Backups (required if staying on local-disk storage)

Uploaded report photos live on local disk (`apps/backend/uploads/`, see `src/storage/` -
`STORAGE_DRIVER=local` by default). That's fine for a single-server pilot, but only if it's
actually backed up - a redeploy or a lost disk otherwise wipes every citizen-submitted photo
with no recovery path.

```bash
# One-off, from the repo root (needs DATABASE_URL in the environment):
set -a; . apps/backend/.env; set +a
./scripts/backup.sh
```

This writes `backups/db-<timestamp>.sql.gz` (a `pg_dump`) and `backups/uploads-<timestamp>.tar.gz`
(the whole uploads folder). `backups/` is gitignored - copy these off the server (S3, another
machine, whatever you have) rather than trusting they'll survive on the same disk you're
backing up.

**Schedule it nightly with cron** (edit `crontab -e`):
```cron
0 2 * * * cd /path/to/civic && set -a && . apps/backend/.env && set +a && ./scripts/backup.sh >> /var/log/civicflow-backup.log 2>&1
```

**Restore** (see the comment at the bottom of `scripts/backup.sh` too):
```bash
gunzip -c backups/db-<timestamp>.sql.gz | psql "$DATABASE_URL"
tar xzf backups/uploads-<timestamp>.tar.gz -C apps/backend/
```

## Nothing here assumes Docker

Everything above was double-checked against the Docker-era `docker-compose.yml` (now
removed) for hostnames that only resolved inside a Docker network (`http://ai:8001`, etc.)
- those only ever existed as environment overrides *within* that compose file itself, never
hardcoded in application source. `AI_SERVICE_URL` is a plain env var everywhere, so plain
`localhost` works with no code changes.
