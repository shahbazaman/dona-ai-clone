# Production deployment checklist

- [ ] `NODE_ENV=production`; the server starts without errors (it refuses mock AI, local storage, missing Redis, wildcard origins)
- [ ] Strong unique `JWT_SECRET` and `ANDROID_SYNC_SECRET`; different from development
- [ ] MongoDB user is least-privilege; IP access list reviewed; TLS on; backups scheduled; **restore tested**
- [ ] Bucket private; scoped key; CORS limited to the frontend origin; lifecycle rules set
- [ ] Redis private with password/TLS
- [ ] Gemini key stored only on API/worker hosts; `GEMINI_MODEL` verified; data-use terms reviewed; budget/quota alerts set in Google Cloud
- [ ] `FRONTEND_URL` exact; Vercel `/api` rewrite edited; cookie works after refresh
- [ ] First admin created; `ALLOW_REGISTRATION=false`; default/demo accounts removed (`npm run seed` never run in production)
- [ ] HTTPS everywhere; HSTS active; security headers verified (securityheaders.com or curl -I)
- [ ] WAF/bot/rate rules configured at the edge (if used)
- [ ] Uptime monitor on `/api/health/ready`; log drain with alerts for 5xx, failed jobs, rate-limit spikes, Gemini 429s
- [ ] `npm audit`, `npm run scan:secrets`, CI green on the release commit
- [ ] Privacy policy, terms, recording-consent wording reviewed by a lawyer
- [ ] Retention policy decided; manual deletion procedure written (clean-up job not implemented)
- [ ] Android: HTTPS URL, tested on at least one Samsung and one Xiaomi/Oppo/Vivo device
- [ ] Incident contact and secret-rotation steps written down
