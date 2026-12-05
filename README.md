# Voice Insights Clone

A full-stack call-recording analysis platform inspired by the layout and workflows of a reference product (Dona AI). Original code, configurable branding.

**Upload or sync recordings → private storage → queue → Gemini transcription, translation, summary, sentiment and agent-quality analysis → dashboards, call log, reports.**

> **Read [`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md) first.** It lists exactly what is tested, what is only written, and what is not implemented. The Android app has never been compiled, and nothing has been run against a real database or Gemini yet.

```
frontend/            React 19 + Vite + TypeScript + Tailwind 4 (shadcn-style components, TanStack Query, RHF + Zod, Wavesurfer, Recharts)
backend/             Express 4 + TypeScript + Mongoose, Zod validation, BullMQ worker, Gemini + S3 abstractions
android-app/         Kotlin companion app (WorkManager, Room, Storage Access Framework, Keystore)
reference-analysis/  What was learned from the reference files, page mapping, assumptions
docs/                API, schema, AI pipeline, Android sync, deployment, security, privacy, backup
```

## Quick start (Windows, local)

Prerequisites: Node.js 22 LTS, Git, a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster. Redis, Gemini and S3 are **not** needed to try the app.

```powershell
npm install                          # root: installs the dev runner
npm run install:all                  # installs backend + frontend
copy .env.example backend\.env       # then edit backend\.env: MONGODB_URI, JWT_SECRET, ANDROID_SYNC_SECRET
npm run dev                          # API on :4000, web on :5173
```

Open http://localhost:5173, choose **Create an organization**, upload an audio file. With `AI_MODE=mock` (default) you get clearly flagged fake results, which is perfect for exploring the UI. Set `AI_MODE=gemini` and `GEMINI_API_KEY` for real processing.

More: [`ANTIGRAVITY_SETUP.md`](ANTIGRAVITY_SETUP.md) · [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) · [`android-app/README.md`](android-app/README.md)

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | API + web together |
| `npm run dev:worker` | Standalone BullMQ worker (needs `REDIS_URL`) |
| `npm run typecheck` / `npm test` / `npm run build` | Both packages |
| `npm run seed` | Dev-only demo admin (`admin@example.com`) |
| `npm run scan:secrets` | Scan for committed secrets |

End-to-end test with a real database: `cd backend && set MONGODB_TEST_URI=mongodb://127.0.0.1:27017/dona_test && npm test` (PowerShell: `$env:MONGODB_TEST_URI="..."`).

## What is confirmed vs added

Pages and flows taken from the reference files are listed in `reference-analysis/REFERENCE_INVENTORY.md`. Everything else (login screens, device registration, reports, security controls, Android app, queue worker) is a sensible addition, not a claim about the original product.

## Legal

Recordings are personal data. Consent and call-recording law vary by country. See `docs/PRIVACY_AND_DATA_HANDLING.md`. This project does not claim GDPR, DPDP or any other compliance.
