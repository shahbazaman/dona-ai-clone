# Implementation Status

Legend: **T** = completed and tested (automated test ran and passed here) · **I** = implemented but not tested · **P** = partially implemented · **N** = not implemented · **B** = blocked by an external service or platform

"Tested" means an automated test ran in the build environment. This environment had no MongoDB, Redis, Gemini access, object storage, Android SDK or physical phone, so everything that needs them is **I**, never **T**.

## Verified in this build

| Check | Result |
|---|---|
| Backend TypeScript type-check and production build | Passed |
| Backend tests (`backend/tests`) | 59 passed, 8 skipped (end-to-end flow needs a real MongoDB: set `MONGODB_TEST_URI`) |
| Frontend type-check and production build | Passed |
| Frontend tests | 12 passed |
| `npm audit` (backend, frontend, root) | 0 vulnerabilities |
| Secret scan and frontend-bundle check | Clean |
| Android build and unit tests | **Not run** (no Android SDK). Source and 8 JVM unit tests are written. |
| Real Gemini call, real MongoDB, Redis, S3 | **Not run** |

## Features

| Feature | Status | Notes |
|---|---|---|
| Reference analysis, page map | T (documents) | See `reference-analysis/`. Only 26 SingleFile captures + 1 screenshot were usable. |
| Login, register, forgot/reset UI | T (form validation, redirect, error display) | Auth pages were never captured: original design |
| Password hashing (bcrypt 12), lockout, refresh rotation + reuse detection | I | Logic needs MongoDB; JWT checks, tokenVersion revocation and CSRF header are tested with mocks |
| Access-token validation, expiry, alg=none, revoked/disabled users | T | |
| Role/privilege checks (admin endpoints, delete_calls) | T | Tested with mocked models |
| Organization isolation (IDOR) | T (query scoping, mocked) / I (against a real DB) | E2E test written, skipped |
| Mass-assignment and NoSQL-operator rejection | T | |
| Rate limiting (global, auth, upload, AI, integration) | T (login) / I (others) | |
| Security headers, CORS allow-list, no stack traces | T | |
| Upload: type/size/consent validation, magic-byte sniffing, duplicate check | T (validation, sniffing) / I (storage round trip) | |
| Signed URL upload and download (local provider) | T (token signing, tamper/expiry/traversal) / I (file transfer) | |
| S3-compatible storage provider | I | Needs a real bucket. Bucket CORS must be configured (see DEPLOYMENT.md) |
| Resumable interrupted uploads | I | |
| Processing state machine, idempotent stages | I | Mock provider drives it in the e2e test (skipped) |
| BullMQ queue + separate worker, retry/backoff, failed-job set | I | Needs Redis |
| In-process dev queue | I | Not durable; development only |
| Gemini client (Files API, JSON schema, retry, cleanup) | I (B) | Needs a key. Default model name is unverified: confirm `GEMINI_MODEL` |
| Output schema validation, retry classification, backoff | T | |
| Performance scoring with evidence verification | T | Scores without verifiable quotes become "insufficient evidence" |
| Transcript, speakers, timestamps (never fabricated) | T (normalisation) / I (real audio) | |
| Translation as separate service, cached, chunked | I | |
| Summary, insights, performance services | I | |
| Template / group prompt enhancement | I | |
| Long-recording splitting | **N** | Recordings above `MAX_DURATION_MIN` are rejected with a clear message, never truncated |
| Dashboard (stats, charts, sentiment, agents, periods) | T (period maths) / I (aggregation) | |
| Dashboard drag-to-zoom, custom date picker | **N** | API supports `custom` ranges; no UI |
| Call log: search, filters, sort, pagination | T (render) / I (queries) | Bulk operations: **N** |
| Call detail: player, transcript, translation, summary, insights, history, delete | I | UI renders; needs live data |
| Transcript text editing / speaker renaming | **P** | API endpoint exists; no UI |
| Reports: TXT, PDF, DOCX, CSV (formula-injection safe) | T (CSV escaping) / I (generation) | |
| Templates, groups, users, privileges, integrations, queue, settings, org profile, profile + API keys | I | Pages and APIs written |
| Integration ingest endpoint | I | Transcript text only; "custom mapping" **N** |
| MCP server | **N** | Page is informational and says so. Spec marks MCP optional |
| Billing | **P** | Display only; no payment processor |
| Bell / notifications, email delivery (invites, reset) | **N** | Admins copy one-time links by hand |
| Email verification, 2FA | **N** | Documented as future work |
| Retention clean-up job, account deletion, data export | **N** | `retainUntil` is stored; nothing deletes expired audio yet. Manual deletion works. |
| Malware scanning of uploads | **N** | Magic-byte validation only |
| Audit log | I | Written for key actions; no viewer UI |
| Light theme | T (tokens from reference) | Dark theme **assumed** (never captured) |
| Responsive layout | I | Mobile layout is an assumption; not checked on devices |
| Devices list / disconnect (Profile page) | I | |
| Android project (Kotlin, WorkManager, Room, SAF, Keystore) | I (B) | Never compiled. Expect small build fixes on first sync |
| Android on Samsung/Xiaomi/Vivo/Oppo/Realme/OnePlus | **B** | No devices. Folder hints are suggestions only |
| WAF / firewall | Documented | Deployment-specific (`docs/SECURITY.md`) |
| Backups and restore drill | Documented | Restore never tested here |
| CI (typecheck, tests, build, audit, secret scan) | I | Workflow written; not run on GitHub |

## Known risks and limits

- Refresh cookie is `SameSite=Strict`: frontend and API must be same-site (use the Vercel rewrite or sibling subdomains).
- Mongoose, Zod, TypeScript, Vite and React in this project are newer major versions than most documentation. Expect to read current docs when upgrading.
- AI scores are assistive and can be wrong. They are labelled as AI-generated throughout.
