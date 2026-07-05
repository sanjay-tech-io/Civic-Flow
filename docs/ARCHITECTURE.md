# CivicFlow AI Architecture

CivicFlow AI is a local enterprise municipal platform built from three services: a Next.js frontend, a Fastify API, and a FastAPI AI service. PostgreSQL stores all operational data (including hashed refresh tokens) through Prisma, Socket.IO broadcasts live civic operations from within the same Fastify process, and Firebase Cloud Messaging sends push notifications. There is no Redis and no separate worker process - the AI-verification/duplicate/severity and completion-validation pipelines run in-process, fired via `setImmediate` after the triggering HTTP response is sent.

## Eight Levels

1. Citizen reporting: camera/file capture, GPS, category, voice-to-text, and offline draft behavior.
2. AI authenticity: EXIF checks, hash matching, and tamper scoring.
3. AI relevance: CLIP image-text similarity and YOLO object evidence.
4. Duplicate intelligence: GPS radius, pHASH/aHASH, and semantic similarity.
5. Severity and routing: rule scoring, accessibility boost, RAG context, and department mapping.
6. Worker automation: task assignment, live GPS, navigation, completion evidence.
7. Completion validation: location proximity, image similarity, segmentation/difference scoring.
8. Municipal analytics: dashboards, heatmaps, worker performance, department metrics, audit logs.

## Runtime Flow

Citizen submits a report to Fastify. The report is persisted as `PENDING`, media metadata is attached, and the response is sent back immediately. Right after, `setImmediate` fires the in-process AI pipeline (`modules/reports/ai-pipeline.service.ts`): it calls the AI service for verification, then duplicate-check, then severity/routing, updating the report and optionally creating a task at each stage, emitting Socket.IO events and notifications directly as it goes. Task completion follows the same pattern via `modules/tasks/completion-pipeline.service.ts`. Municipal dashboards subscribe to the municipal room and refresh on report/task events.

## ASCII Diagram

```text
+-------------+        HTTP/Socket.IO        +----------------+
| Next.js UI  | <--------------------------> | Fastify API    |
| Port 3000   |                              | Port 4000      |
+------+------+                              +-------+--------+
       |                                             |
       | Leaflet + OSM tiles / ORS API               | in-process pipeline
       |                                             | (setImmediate)
       v                                             v
+-------------+                           +----------+-----+
| ORS API     |                           | PostgreSQL 16  |
+-------------+                           | civicflow_db   |
                                            +--------+-------+
                                                     |
                                                     v
                                            +--------+-------+
                                            | FastAPI AI     |
                                            | Port 8001      |
                                            +----------------+
```

## Security

Passwords are hashed with bcrypt round 12. JWT access tokens expire in 15 minutes; refresh tokens are hashed (SHA-256) and stored in the `RefreshToken` Postgres table with an expiry, rotating on every refresh. Fastify uses Helmet, CORS is limited to localhost frontend, and route groups enforce RBAC. State changes are captured in `AuditLog`.
