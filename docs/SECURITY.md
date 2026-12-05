# Security

Recordings, transcripts and agent scores are sensitive. This document lists threats, controls, and **what is not done**. It is not a penetration-test report or a compliance certificate.

## Threat model (summary)
| Asset | Entry points | Threats | Mitigations |
|---|---|---|---|
| Accounts | login, reset, refresh | credential stuffing, brute force, session theft, CSRF | bcrypt(12), per-IP limiter, 5-failure 15-min lockout, uniform errors + timing equalisation, 15-min access tokens in memory only, rotating HttpOnly SameSite=Strict refresh cookie with reuse detection, `X-Requested-With` on cookie endpoints, tokenVersion invalidation on password change/disable |
| Recordings & derived data | `/recordings*`, signed URLs, reports | IDOR, cross-tenant leak, public links | `organizationId` in every query, 404 for foreign ids, member scope (`view_all_calls`), private bucket, 10-min signed URLs issued only after an ownership check, audited |
| Upload path | upload-url, PUT, complete | malware/odd files, path traversal, oversize, abuse | extension + MIME + **magic-byte** check, size and duration limits, server-generated random keys, size verified after upload, consent flag, per-user limits |
| Database | any input | NoSQL injection, mass assignment | `$`-key stripping, strict Zod schemas (`strictObject`), typed filters, regex escaping |
| AI | transcripts | prompt injection, cost abuse, bad JSON | transcript delimited and declared untrusted, output schema validation, no model output is executed, evidence check on scores, rate limits, idempotent jobs, usage tracking |
| Android | sync API | stolen device, MITM | Keystore-encrypted revocable token, HTTPS only, no secrets in APK, minimal permissions |
| Infrastructure | network | exposed DB/Redis/bucket | documented restrictions; startup refuses insecure production config |

## Controls in code
Helmet (strict API CSP, HSTS in production), explicit-origin CORS with credentials, request ids, 1 MB JSON limit, safe JSON errors (no stack traces ever), pino with redaction of tokens/passwords/URLs/transcripts, audit log, secrets only from environment, `.gitignore` + `scan-secrets` script, CI with `npm audit`.

## Firewall / WAF (deployment-specific, not in the ZIP)
- **Cloudflare** (or similar) in front of the API: enable managed rules, bot protection and rate rules for `/api/auth/*`. Which rules are free vs paid changes: check your plan. A WAF is an extra layer, **not** a substitute for the controls above.
- **Vercel** has no traditional server firewall; use its platform firewall/rate-limit features where your plan offers them.
- **Atlas**: IP access list + TLS. **Redis**: private/TLS/password. **Bucket**: private, minimal-scope key.
- A classic host firewall (ufw/security groups) applies only if you run your own VM. Managed PaaS hosts expose only the ports they route.

## Remaining risks (be aware)
1. Reset/invite links are shown to admins; no email sending. 2. No 2FA, no email verification. 3. No malware scanner. 4. Retention clean-up job and account/data export are not implemented. 5. Access tokens cannot be revoked within their 15-minute life except via tokenVersion changes (which are done on password change/disable/role change). 6. `unsafe-inline` styles in the SPA CSP (Tailwind/Recharts inline styles). 7. The local-storage provider must never be used in production. 8. Dependencies are very recent major versions; review release notes when updating. 9. Backups/restore never tested. 10. Gemini is a third-party processor.

## Secret rotation
`JWT_SECRET`: change and redeploy (everyone must sign in again). `ANDROID_SYNC_SECRET`: change (all devices must re-register). Storage/Gemini/Mongo/Redis: create new credentials, deploy, then delete the old ones. Never reuse values across environments.
