# CivicFlow AI

AI-powered municipal civic issue reporting, accessibility monitoring, verification, worker automation, and analytics platform by Team Neo, PSG Institute of Technology.

## Architecture

CivicFlow AI has 8 levels: citizen reporting, AI authenticity, relevance matching, duplicate clustering, severity prediction, department routing, worker completion validation, and municipal analytics. It runs locally without Docker using Neon (hosted Postgres), Upstash (hosted Redis), Fastify, Next.js, and FastAPI.

## Prerequisites

Install manually:
- Node.js 20+
- Python 3.11+
- A Neon Postgres database (no local Postgres install needed)
- An Upstash Redis database (no local Redis install needed)

## Running the app

See **[RUNNING.md](RUNNING.md)** for the full runbook: one-time Neon/Upstash setup, exact
`npm`/`uvicorn` commands, environment variables and where each one comes from, and how to
run the test suites. Quick version:

```bash
# Terminal 1 - AI service
cd services/ai && ./venv/Scripts/uvicorn main:app --reload --port 8001

# Terminal 2 - Backend API
cd apps/backend && npm run dev

# Terminal 3 - Backend workers (separate process from the API - see RUNNING.md)
cd apps/backend && npm run workers:dev

# Terminal 4 - Frontend
cd apps/frontend && npm run dev
```

Schema changes against Neon are applied manually via the SQL console, never via
`prisma migrate`/`prisma db push` against the live `DATABASE_URL` - see RUNNING.md.

## Environment Variables

| Variable | Purpose |
|---|---|
| DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT, DATABASE_URL | Neon Postgres connection |
| REDIS_URL | Upstash Redis connection (preferred); REDIS_HOST/REDIS_PORT are a fallback for a plain local Redis install |
| JWT_SECRET, JWT_REFRESH_SECRET, JWT_EXPIRES_IN, JWT_REFRESH_EXPIRES_IN | JWT authentication |
| FRONTEND_PORT, FRONTEND_URL, BACKEND_PORT, AI_SERVICE_PORT, AI_SERVICE_URL | Local service ports and CORS/Socket.IO origin |
| FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_CLIENT_ID, FIREBASE_PRIVATE_KEY_ID, FIREBASE_PRIVATE_KEY, FIREBASE_AUTH_URI, FIREBASE_TOKEN_URI | Firebase Admin SDK and FCM |
| GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL | Google OAuth2 login |
| ORS_API_KEY, ORS_BASE_URL | OpenRouteService APIs |
| NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SOCKET_URL, NEXT_PUBLIC_ORS_API_KEY, NEXT_PUBLIC_ORS_BASE_URL | Browser-facing frontend config |

See RUNNING.md for exactly where to obtain each of these.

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
       /     |       |       \
   Neon   Upstash  BullMQ  Firebase FCM
 Postgres  Redis   Workers
              |
              v
        FastAPI AI :8001
   CLIP + YOLO + CNN + Mask R-CNN + FAISS RAG (+ pgvector)
```

Note: BullMQ workers run as their own process (`npm run workers:dev`), not inside the
Fastify backend process - see RUNNING.md.

## Team Neo

- Suthikshan K - Lead
- Sanjay J - UI/UX
- Tharun Balaji S - Backend Dev
