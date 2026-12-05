# Antigravity IDE Setup (Windows)

## 1. Open the project
1. Extract `dona-ai-clone.zip`. You get one folder, `dona-ai-clone`, with `frontend`, `backend`, `android-app`, `docs` inside.
2. In Antigravity choose **File → Open Folder** and pick that `dona-ai-clone` folder.
3. Open the integrated terminal (it starts in the folder root).

## 2. Accounts and values you need
| Need | Where | For |
|---|---|---|
| MongoDB Atlas free cluster + a user with readWrite on one database | atlas.mongodb.com | `MONGODB_URI` (required) |
| Two random secrets | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` | `JWT_SECRET`, `ANDROID_SYNC_SECRET` |
| Gemini API key | aistudio.google.com | `GEMINI_API_KEY` (only for `AI_MODE=gemini`) |
| S3-compatible bucket | Cloudflare R2 / Backblaze B2 | only for production (local disk is used in dev) |
| Redis | Upstash | only for production / the separate worker |

In Atlas, add your current IP under **Network Access** and keep it restricted.

## 3. Run
```powershell
npm install                      # root: installs the dev runner
npm run install:all
copy .env.example backend\.env   # edit it
copy frontend\.env.example frontend\.env
npm run dev
```
- Web: http://localhost:5173 · API health: http://localhost:4000/api/health · readiness: `/api/health/ready`
- Worker (only with Redis): `npm run dev:worker`. Without Redis the API processes jobs itself.
- Missing variables produce a message listing each one.

## 4. Architecture in one paragraph (for you or an AI agent)
Browser/Android → `POST /api/recordings/upload-url` (validates, creates a `Recording`, returns a short-lived signed PUT URL) → client uploads straight to storage → `POST /api/recordings/complete-upload` (server verifies size + magic bytes, then enqueues) → queue (`backend/src/queue/queue.ts`) → `processRecording` (`backend/src/services/pipeline.ts`) runs transcription → optional translation → summary → insights → performance, saving each stage → frontend polls the recording. Every query is scoped by `organizationId` (`recordingScope`). AI calls go through `services/ai/*` and a swappable provider (`gemini` or `mock`).

## 5. Where to change things
| Task | Files |
|---|---|
| UI component / page | `frontend/src/components`, `frontend/src/pages`, routes in `frontend/src/App.tsx`, colours in `frontend/src/index.css` |
| Brand name | `VITE_APP_NAME` in `frontend/.env`, icon in `frontend/public/favicon.svg` |
| New API endpoint | validator in `backend/src/validators/schemas.ts` → handler in `backend/src/controllers` → service in `backend/src/services` → route in `backend/src/routes/index.ts` (always add `requireAuth` + a privilege check + a test) |
| MongoDB model | `backend/src/models/*.ts` (add indexes; keep `organizationId` on every document) |
| Gemini prompts | `backend/src/services/ai/promptTemplates.ts`; output shapes in `schemas.ts` |
| Test audio processing | `AI_MODE=mock` for UI; upload a short MP3/WAV; for real AI set `AI_MODE=gemini` |

## 6. Android
Open `android-app` in Android Studio, let Gradle sync (it generates the wrapper jar), run on a device. The phone needs an **https** server address (deploy the backend, or use a tunnel such as Cloudflare Tunnel; the app refuses plain http). See `android-app/README.md`.

## 7. Troubleshooting
| Symptom | Fix |
|---|---|
| "Invalid or missing environment configuration" | Fill the listed variables in `backend\.env` |
| `MongooseServerSelectionError` | Atlas Network Access does not include your IP, or wrong password (URL-encode special characters) |
| Logged out on every refresh in production | Frontend and API are different sites. Use the `vercel.json` rewrite or subdomains of one domain (`SameSite=Strict` cookie) |
| Audio will not play in production | Add your frontend origin to the bucket's CORS rules (GET, HEAD) |
| Upload to storage fails with CORS error | Bucket CORS must allow PUT and header `Content-Type` from your frontend origin |
| Results say `[MOCK]` | `AI_MODE=mock`. Set `AI_MODE=gemini` and `GEMINI_API_KEY` |
| `model_unavailable` | Change `GEMINI_MODEL` to one listed for your key |
| Jobs stay "pending" | No Redis and not in development: set `REDIS_URL`, run the worker |
