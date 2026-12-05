# Deployment (free-tier first)

Free tiers change, sleep, and have quotas. Check each provider's current limits before relying on them. Nothing here promises unlimited free usage.

## Architecture
```
Browser ──► Vercel (static SPA)  ── /api/* rewrite ──►  API host (long-running Node)  ──► MongoDB Atlas
Android ─────────────────────────── HTTPS ─────────────►  API host                      ──► Private S3-compatible bucket
                                                          Worker host (BullMQ)  ◄──► Upstash Redis;  worker ──► Gemini
```
**The backend is a normal long-running Express server, not a serverless function.** It is *not* packaged for Vercel Functions: the queue, large uploads and PDF generation fit a small always-on host (Render, Railway, Fly.io, a VPS). The BullMQ worker must be a separate always-on process and must never run inside a short-lived function. Free web services on some hosts sleep when idle, which delays the first request and the worker.

## Steps
1. **MongoDB Atlas**: create a free cluster; create a database user with `readWrite` on **one** database (not admin); under Network Access allow only your API/worker egress IPs (free hosts often lack fixed IPs: if you must allow 0.0.0.0/0, use a strong unique password, TLS and the least-privilege user, and accept the risk); never expose it otherwise. Enable backups where your tier allows.
2. **Storage**: create a **private** bucket (e.g. Cloudflare R2). Create an access key limited to that bucket. Add CORS rules: origins = your frontend URL; methods GET, HEAD, PUT; headers `Content-Type`; expose `ETag`. Add a lifecycle rule to expire incomplete multipart uploads. Never enable public access.
3. **Gemini**: create a key at aistudio.google.com. Set `AI_MODE=gemini`, `GEMINI_API_KEY`, and a verified `GEMINI_MODEL`. Review Google's data-use terms for your plan.
4. **Redis**: create an Upstash (or similar) database with TLS and a password; use the `rediss://` URL as `REDIS_URL`. Keep it private.
5. **API host**: build `npm ci && npm run build` (in `backend`), start `npm start`. Set variables (see `.env.example`): `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `ANDROID_SYNC_SECRET`, `FRONTEND_URL` (exact origin), `BACKEND_URL`, `REDIS_URL`, `STORAGE_PROVIDER=s3` + bucket values, `AI_MODE=gemini`, `GEMINI_API_KEY`, `TRUST_PROXY=1`. The server refuses to start in production with mock AI, local storage, or no Redis.
6. **Worker host**: same repo/variables, start `npm run start:worker`.
7. **Frontend on Vercel**: import the repo. Either set *Root Directory* = `frontend` (uses `frontend/vercel.json`) or leave the root (uses `/vercel.json`). **Edit the `/api` rewrite destination to your API URL** so the refresh cookie stays first-party (`SameSite=Strict`). Leave `VITE_API_URL` empty.
8. **CORS**: `FRONTEND_URL` must equal the browser origin exactly (comma-separate several). No wildcards.
9. **Create the first admin** at `/register`, then set `ALLOW_REGISTRATION=false` and redeploy.
10. **Tests in production**: sign in; upload a short file; watch Queue; confirm transcript/summary; try Translate; download a report; register the Android app and sync one file.
11. **Custom domain**: add it in Vercel; update `FRONTEND_URL`, bucket CORS and the rewrite. Same-site subdomains (`app.` and `api.`) also work.

## Local development without paid services
`AI_MODE=mock`, `STORAGE_PROVIDER=local`, no Redis, Atlas free cluster only.

## Known limitations
Free-tier sleeping workers, request/storage quotas, Atlas M0 limits, Upstash command quotas, Gemini free-tier rate limits. Large backlogs will take time.
