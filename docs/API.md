# CivicFlow AI API

Base URL: `http://localhost:4000/api/v1`

Authentication uses JWT access tokens in the `Authorization: Bearer <token>` header and refresh tokens in httpOnly cookies.

## Auth
- `POST /auth/register` creates a citizen account.
- `POST /auth/login` authenticates any role and returns access and refresh tokens.
- `POST /auth/refresh` rotates a valid refresh token.
- `POST /auth/logout` invalidates a refresh token.
- `GET /auth/oauth/google` redirects to Google OAuth.
- `GET /auth/oauth/google/callback` receives OAuth callback codes.
- `GET /auth/me` returns the authenticated profile.

## Reports
- `POST /reports/create` creates a report and queues AI verification and duplicate checks.
- `GET /reports/:id` returns one report with media, citizen, task, and department.
- `GET /reports/citizen/my` returns the authenticated citizen reports.
- `GET /reports/dashboard` returns municipal reports with optional status, severity, category, dept filters.
- `PATCH /reports/:id/assign` assigns a report to a worker and department.
- `PATCH /reports/:id/status` updates report status.
- `GET /reports/map` returns verified map pins.
- `GET /reports/heatmap` returns `[lat,lng,weight]` heatmap points.

## Tasks
- `GET /tasks/worker/my` lists assigned worker tasks.
- `GET /tasks/:id` returns task detail.
- `POST /tasks/:id/complete` submits completion evidence.
- `GET /tasks/:id/validation` returns validation status.

## Workers
- `GET /workers` lists workers with stats.
- `GET /workers/:id/score` returns worker score breakdown.
- `POST /workers/location` updates live worker GPS.
- `GET /workers/locations` returns worker live GPS pins.

## Analytics
- `GET /analytics/dashboard` returns municipal KPI summary.
- `GET /analytics/citizen/:id` returns citizen trust metrics.
- `GET /analytics/worker/:id` returns worker metrics.
- `GET /analytics/heatmap` returns GPS issue density.
- `GET /analytics/department` returns department efficiency metrics.

## Notifications
- `GET /notifications/my` lists notifications.
- `PATCH /notifications/:id/read` marks one read.
- `POST /notifications/fcm-token` stores an FCM token.

## Admin
- `GET /admin/users` lists users.
- `PATCH /admin/users/:id/role` changes role.
- `GET /admin/audit-logs` lists audit logs.
- `GET /admin/system-health` checks Fastify, PostgreSQL, Redis, and AI service.
- `GET /admin/departments` lists departments.
- `POST /admin/departments` creates a department.
- `PATCH /admin/departments/:id` updates a department.

## AI Service
Base URL: `http://localhost:8001`
- `POST /ai/verify-image`
- `POST /ai/check-relevance`
- `POST /ai/check-duplicate`
- `POST /ai/predict-severity`
- `POST /ai/route-department`
- `POST /ai/validate-completion`
