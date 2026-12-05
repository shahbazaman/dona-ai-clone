# API

Base path `/api`. JSON responses: `{ "success": true, "data": ... }` or `{ "success": false, "error": { "code", "message", "requestId", "details?" } }`.
Auth: `Authorization: Bearer <access token>` (15 min). Refresh: `POST /auth/refresh` with the HttpOnly cookie **and** header `X-Requested-With: XMLHttpRequest`.
Android: `Authorization: Device <token>`. Every protected route is deny-by-default and scoped to the caller's organization. Other organizations' ids return **404**.

| Method & path | Auth | Notes |
|---|---|---|
| GET `/health`, `/health/ready` | none | safe operational info only |
| POST `/auth/register` | none | creates organization + admin. Needs `acceptTerms: true`. Disable with `ALLOW_REGISTRATION=false` |
| POST `/auth/login` · `/auth/refresh` · `/auth/logout` | none/cookie | refresh rotates tokens; reuse revokes the session family |
| POST `/auth/forgot-password` · `/auth/reset-password` | none | generic response; token single-use, 30 min. No email is sent |
| GET `/auth/me` · PATCH `/auth/profile` · POST `/auth/change-password` | user | password change ends all sessions |
| POST `/recordings/upload-url` | user | body: filename, mimeType, fileSize, checksum (sha-256 hex), consentConfirmed, optional metadata. 409 + `details.recordingId` on duplicate. Resumes unfinished uploads |
| POST `/recordings/complete-upload` | owner | verifies size + magic bytes, enqueues. Idempotent |
| GET `/recordings` | user | query: q, agent, status, sentiment, direction, language, from, to, sort, order, page, pageSize (max 100) |
| GET `/recordings/:id` | user | recording + transcript + translations + summary + analysis (never `storageKey`) |
| DELETE `/recordings/:id` | `delete_calls` | removes audio and all derived data |
| POST `/recordings/:id/reprocess` | user, rate-limited | clears derived data, re-queues |
| GET `/recordings/:id/transcript|translation|summary|insights|history` | user | |
| PATCH `/recordings/:id/transcript` | user | edit segments, rename speakers |
| POST `/recordings/:id/translate` | user, rate-limited | `{ targetLanguage, regenerate? }`, cached per language |
| PUT `/recordings/:id/score-review` | admin | overrides stored beside AI scores |
| GET `/recordings/:id/audio-url` | user | short-lived signed URL; audited |
| GET `/dashboard/stats` · `/analytics` · `/recent-recordings` | user | `period=all|today|yesterday|7d|30d|custom` |
| GET `/reports/recordings/:id/txt|pdf|docx`, `/reports/analytics/csv` | user | |
| POST `/devices/register` · GET `/devices` · DELETE `/devices/:id` | user | token shown once; revoke any time |
| GET `/mobile/me` · POST `/mobile/sync/init` · `/mobile/sync/complete` · GET `/mobile/sync/history` | device | |
| GET/POST `/licences` | admin | device licence codes |
| `/templates` CRUD, POST `/templates/samples` | list: user; write: `manage_templates` | |
| `/user-groups`, `/users`, `/users/:id/privileges`, `/users/:id/send-reset`, `/privileges` | admin | cannot remove the last admin or yourself |
| `/integrations` (+ DELETE) | `manage_integrations` | key shown once |
| POST `/integration/:orgSlug/call` | integration key (`x-api-key`) | JSON metadata + `transcript` text |
| `/api-keys` | list: user; create: `manage_api_keys` | |
| GET/PUT `/settings`, GET/PUT `/organization`, GET `/billing` | admin / `manage_settings` | |
| GET `/queue`, POST `/queue/reprocess-failed` | `manage_queue` | |
| PUT/GET `/storage/local/:token` | signed token | development storage only |

Rate limits (per IP or per user): global 300/min, auth 20/15 min, password reset 5/h, uploads 120/h, AI actions 30/h, integration 120/min.
