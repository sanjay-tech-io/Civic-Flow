# Running CivicFlow locally (no Docker)

This project runs as five plain processes on your machine: the Next.js frontend, the
Fastify backend API, the BullMQ workers (**a separate process from the API**), and the
FastAPI AI service - talking to a hosted Postgres (Neon) and a hosted Redis (Upstash).
Nothing here depends on Docker.

## Prerequisites

- Node.js 20+
- Python 3.11+
- A Neon Postgres database (already provisioned - see "Database" below)
- An Upstash Redis database (see "Redis" below)

## One-time setup

### 1. Database (Neon)

`apps/backend/.env`, `services/ai/.env`, and `apps/frontend/.env.local` already point
`DATABASE_URL` at your Neon database. Before starting anything, make sure Neon actually has
the schema and data:

1. Restore your data dump (if you haven't yet): the `pg_restore` command from the Phase 1
   summary, run against Neon's **non-pooled** endpoint.
2. Apply the manual SQL block (also from the Phase 1/3 summaries) in the Neon SQL console:
   the `ReportStatusHistory` table, the recommended indexes, and (optional, for RAG
   persistence) the `pgvector` extension + `ReportEmbedding` table.

Do **not** run `prisma migrate dev` or `prisma db push` against the Neon `DATABASE_URL` -
schema changes here must go through the manual SQL console per this project's rules.
Once Neon's schema matches `apps/backend/prisma/schema.prisma`, you only ever need:

```bash
cd apps/backend
npx prisma generate   # regenerates the TS client from the schema, no DB connection needed
```

### 2. Redis (Upstash)

1. Create a free database at Upstash (console.upstash.com).
2. On the database's detail page, copy the connection string labeled for TLS/ioredis - it
   looks like `rediss://default:<token>@<region>.upstash.io:<port>`.
3. Paste it into `REDIS_URL` in `apps/backend/.env`:
   ```
   REDIS_URL=rediss://default:AbC123...@us1-example-12345.upstash.io:12345
   ```
`REDIS_HOST`/`REDIS_PORT` in that file are only a fallback used when `REDIS_URL` is empty
(a plain local Redis install with no auth) - with `REDIS_URL` set, they're ignored.
`services/ai/.env` also has `REDIS_HOST`/`REDIS_PORT` vars, but the Python AI service
doesn't use Redis for anything - they're vestigial, safe to ignore.

### 3. Install dependencies

```bash
cd apps/backend && npm install
cd ../frontend && npm install
cd ../../services/ai && python -m venv venv
# Windows:
./venv/Scripts/pip install -r requirements.txt
# macOS/Linux:
source venv/bin/activate && pip install -r requirements.txt
```

### 4. Seed reference data (optional but recommended)

Departments (Road Division, Water Works, etc.) and demo accounts are used by the routing
logic and for logging in without registering a new account first:

```bash
cd apps/backend
npm run seed
```

## Starting everything (recommended order)

Upstash and Neon are always-on hosted services - nothing to start for those. Start the AI
service first since the backend workers call it; the backend API and workers can start in
either order relative to each other, but workers before frontend doesn't matter either way.

| # | Terminal | Directory | Command |
|---|---|---|---|
| 1 | AI service | `services/ai` | `./venv/Scripts/uvicorn main:app --reload --port 8001` (or `venv/bin/uvicorn ...` on macOS/Linux) |
| 2 | Backend API | `apps/backend` | `npm run dev` |
| 3 | Backend workers | `apps/backend` | `npm run workers:dev` |
| 4 | Frontend | `apps/frontend` | `npm run dev` |

That's **4 terminal windows** running simultaneously. `AI_SERVICE_PORT=8001` in
`apps/backend/.env` is just documentation - uvicorn's actual port comes from the `--port`
flag above, so if you change one, change both (and `AI_SERVICE_URL`).

### Are the BullMQ workers a separate process?

**Yes, explicitly.** `apps/backend/src/app.ts` only builds and starts the Fastify HTTP
server - it never constructs a BullMQ `Worker`. All five workers (`ai-verification`,
`duplicate`, `severity`, `completion-validation`, `notification`, plus the `analytics`
cron-style worker) live in `apps/backend/src/workers/*.worker.ts` and are started together
by `apps/backend/src/workers/index.ts`, run via:

```bash
npm run workers        # tsx src/workers/index.ts, one-shot
npm run workers:dev     # tsx watch src/workers/index.ts, restarts on file changes
```

If you only start the API (`npm run dev`) and never start the workers process, reports
will get created and sit in `PENDING` forever - nothing will ever pick the BullMQ jobs off
the queue.

## Running the test suites (no Docker required)

Both suites mock everything they'd otherwise need a real service for - neither one talks
to Neon, Upstash, or a running AI service.

```bash
# Backend: vitest run
cd apps/backend
npm test
```
`test/reportLifecycle.test.ts` mocks `bullmq`'s `Worker` class, the Prisma client (an
in-memory fake, `test/fixtures/fakePrisma.ts`), the AI HTTP client, the Redis-backed socket
emitter, and every BullMQ queue - it calls the workers' exported processor functions
directly and never opens a real network connection.

```bash
# AI service: pytest
cd services/ai
./venv/Scripts/pip install -r requirements-dev.txt   # adds pytest + httpx on top of requirements.txt
./venv/Scripts/python -m pytest tests/ -v
```
Each test mounts a single module's router on a bare FastAPI app with fake objects standing
in for `clip`/`yolo`/`tamper`/`mask`/`retriever` in `app.state` (see `tests/conftest.py`) -
none of the real torch/transformers/ultralytics models are loaded, and nothing connects to
Postgres or Redis.

## Environment variables reference

| Variable | Where it's used | Where to get it |
|---|---|---|
| `DATABASE_URL`, `DB_*` | backend, AI service | Neon console connection string |
| `REDIS_URL` | backend | Upstash console, TLS/ioredis connection string |
| `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN` | backend | Any strong random string you generate yourself |
| `FRONTEND_URL` | backend (CORS + Socket.IO origin) | `http://localhost:3000` for local dev |
| `AI_SERVICE_URL` | backend | `http://localhost:8001` for local dev - must match the `--port` you run uvicorn with |
| `FIREBASE_*` | backend | Firebase console → Project Settings → Service Accounts |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | backend | Google Cloud Console → OAuth credentials |
| `ORS_API_KEY`, `ORS_BASE_URL` | backend + frontend | OpenRouteService dashboard |
| `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SOCKET_URL`, `NEXT_PUBLIC_ORS_API_KEY`, `NEXT_PUBLIC_ORS_BASE_URL` | frontend only | Same values as above, prefixed for client-side use |

## Nothing here assumes Docker

Everything above was double-checked against the Docker-era `docker-compose.yml` (now
removed) for hostnames that only resolved inside a Docker network (`redis://redis`,
`http://ai:8001`, etc.) - those only ever existed as environment overrides *within* that
compose file itself, never hardcoded in application source. `AI_SERVICE_URL` and
`REDIS_URL`/`REDIS_HOST` are plain env vars everywhere, so plain `localhost` (or Upstash's
hosted host) works with no code changes.
