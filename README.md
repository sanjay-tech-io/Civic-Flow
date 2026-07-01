# CivicFlow AI

AI-powered municipal civic issue reporting, accessibility monitoring, verification, worker automation, and analytics platform by Team Neo, PSG Institute of Technology.

## Architecture

CivicFlow AI has 8 levels: citizen reporting, AI authenticity, relevance matching, duplicate clustering, severity prediction, department routing, worker completion validation, and municipal analytics. It runs locally without Docker using PostgreSQL, Redis, Fastify, Next.js, and FastAPI.

## Prerequisites

Install manually:
- Node.js 20+
- Python 3.11+
- PostgreSQL 16 from postgresql.org
- Redis 7 from redis.io and run it with `redis-server`

## One-Time Database Setup

```bash
# Create the database in psql
psql -U postgres -c "CREATE DATABASE civicflow_db;"

# Run Prisma migrations
cd apps/backend
npm install
npx prisma migrate dev --name init
npx prisma generate
npx ts-node prisma/seed.ts
```

Required Prisma commands:

```bash
cd apps/backend
npx prisma migrate dev --name init
npx prisma generate
npx ts-node prisma/seed.ts
```

## Start Services

```bash
# Terminal 1 - Redis if not running as a service
redis-server

# Terminal 2 - Backend
cd apps/backend
npm run dev

# Terminal 3 - AI Service
cd services/ai
pip install -r requirements.txt
uvicorn main:app --port 8001 --reload

# Terminal 4 - Frontend
cd apps/frontend
npm install
npm run dev
```

## Environment Variables

| Variable | Purpose |
|---|---|
| DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT, DATABASE_URL | PostgreSQL connection |
| REDIS_HOST, REDIS_PORT | Redis connection |
| JWT_SECRET, JWT_REFRESH_SECRET, JWT_EXPIRES_IN, JWT_REFRESH_EXPIRES_IN | JWT authentication |
| FRONTEND_PORT, BACKEND_PORT, AI_SERVICE_PORT, AI_SERVICE_URL | Local service ports |
| FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_CLIENT_ID, FIREBASE_PRIVATE_KEY_ID, FIREBASE_PRIVATE_KEY, FIREBASE_AUTH_URI, FIREBASE_TOKEN_URI | Firebase Admin SDK and FCM |
| GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL | Google OAuth2 login |
| ORS_API_KEY, ORS_BASE_URL | OpenRouteService APIs |
| NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SOCKET_URL, NEXT_PUBLIC_ORS_API_KEY, NEXT_PUBLIC_ORS_BASE_URL | Browser-facing frontend config |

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
 PostgreSQL Redis  BullMQ  Firebase FCM
              |
              v
        FastAPI AI :8001
   CLIP + YOLO + CNN + Mask R-CNN + FAISS RAG
```

## Team Neo

- Suthikshan K - Lead
- Sanjay J - UI/UX
- Tharun Balaji S - Backend Dev
