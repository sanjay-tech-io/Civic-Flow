# CivicFlow AI

AI-powered municipal civic issue reporting, accessibility monitoring, verification, worker automation, and analytics platform by Team Neo, PSG Institute of Technology.

## Architecture

CivicFlow AI has 8 levels: citizen reporting, AI authenticity, relevance matching, duplicate clustering, severity prediction, department routing, worker completion validation, and municipal analytics. It runs locally without Docker using Neon (hosted Postgres), Fastify, Next.js, and FastAPI. The AI pipeline (verification, duplicate check, severity/routing) and refresh-token storage run in-process against Postgres - no Redis, no separate worker process.

## Prerequisites

Install manually:
- Node.js 20+, pnpm
- Python 3.11+
- A Neon Postgres database (no local Postgres install needed)

## Running the app

See **[RUNNING.md](RUNNING.md)** for the full runbook: one-time Neon setup, exact
`pnpm`/`uvicorn` commands, environment variables and where each one comes from, and how to
run the test suites. Quick version:

```bash
# Terminal 1 - AI service
cd services/ai && ./venv/Scripts/uvicorn main:app --reload --port 8001

# Terminal 2 - Backend API
cd apps/backend && pnpm dev

# Terminal 3 - Frontend
cd apps/frontend && pnpm dev
```

Schema is currently fully applied to Neon (as of Phase 3). Future schema changes should be
reviewed carefully before running against the shared `DATABASE_URL` - generate the SQL with
`prisma migrate diff` first and read it, rather than running `prisma migrate dev` directly
against a database with real data in it. See RUNNING.md.

## Environment Variables

| Variable | Purpose |
|---|---|
| DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT, DATABASE_URL | Neon Postgres connection |
| JWT_SECRET, JWT_REFRESH_SECRET, JWT_EXPIRES_IN, JWT_REFRESH_EXPIRES_IN | JWT authentication (refresh tokens are stored, hashed, in the `RefreshToken` Postgres table) |
| FRONTEND_PORT, FRONTEND_URL, BACKEND_PORT, AI_SERVICE_PORT, AI_SERVICE_URL | Local service ports and CORS/Socket.IO origin |
| FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_CLIENT_ID, FIREBASE_PRIVATE_KEY_ID, FIREBASE_PRIVATE_KEY, FIREBASE_AUTH_URI, FIREBASE_TOKEN_URI | Firebase Admin SDK and FCM |
| GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL | Google OAuth2 login |
| ORS_API_KEY, ORS_BASE_URL | OpenRouteService APIs |
| NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SOCKET_URL, NEXT_PUBLIC_ORS_API_KEY, NEXT_PUBLIC_ORS_BASE_URL | Browser-facing frontend config |
| STORAGE_DRIVER, NODE_ENV | Upload storage adapter selection; production vs. dev error verbosity |

See RUNNING.md for exactly where to obtain each of these.

## Uploaded media storage

Report photos/videos are saved via a small `StorageAdapter` interface (`apps/backend/src/storage/`)
rather than being wired directly into the uploads route. `STORAGE_DRIVER=local` (the default)
uses `LocalDiskAdapter` - the current behavior, saving to `apps/backend/uploads/` and serving
it back at `/uploads/*`. That's a perfectly reasonable choice for a single-server pilot **as
long as it's actually backed up** - see the Backups section in RUNNING.md, and run
`scripts/backup.sh` on a schedule.

`STORAGE_DRIVER=s3` selects `S3Adapter`, which is intentionally unimplemented (it throws a
clear error telling you so). Implement it with `@aws-sdk/client-s3` (or swap in a Cloudinary/GCS
adapter following the same `StorageAdapter` interface) before you scale past one server, or
the moment losing uploaded photos to a disk failure or redeploy becomes unacceptable. Note
`apps/backend/src/utils/aiClient.ts`'s `loadLocalFile()` also assumes local-disk paths when
feeding images to the AI service - that needs updating too if you switch adapters.

## API Reference

See `docs/API.md` for the full route reference. Swagger is exposed at `http://localhost:4000/docs` after the backend starts.

## Architecture Diagram

```text
Citizen/Officer/Worker/Admin Browser
              |
              v
        Next.js Frontend :3000
              |
      HTTP + Socket.IO + ORS
              v
        Fastify Backend :4000
         /          \
      Neon      Firebase FCM
    Postgres
        |
        v
   FastAPI AI :8001
   CLIP + YOLO + CNN + Mask R-CNN + FAISS RAG (+ pgvector)
```

Note: the AI verification/duplicate/severity pipeline and completion validation run
in-process inside the Fastify backend (fired via `setImmediate` right after the
citizen/worker-facing response is sent) - there is no separate worker process to start.

## Team Neo

- Suthikshan K - Lead
- Sanjay J - UI/UX
- Tharun Balaji S - Backend Dev
