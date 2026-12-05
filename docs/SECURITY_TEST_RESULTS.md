# Security test results

Run in the build environment (no MongoDB/Redis/Gemini/S3). **T** = automated test passed · **I** = implemented, not testable here · **D** = needs deployment configuration.
Tests: `backend/tests/http-security.test.ts`, `unit.test.ts` (59 passing), `e2e-flow.test.ts` (8, skipped without `MONGODB_TEST_URI`), `frontend/src/test/app.test.tsx` (12 passing).

| # | Required check | Result | Evidence / gap |
|---|---|---|---|
| 1 | Unauthenticated users cannot use protected APIs | **T** | 14 routes return 401; garbage, wrong-scheme and `alg=none` tokens rejected |
| 2 | User A cannot read User B's data | **T** (mocked models) / **I** (real DB) | Query filter proven to include the caller's `organizationId`; foreign id returns 404; e2e version skipped |
| 3 | Expired and revoked tokens rejected | **T** | expired JWT, tokenVersion bump, disabled user, org mismatch. Refresh-token reuse detection: **I** |
| 4 | Invalid file formats rejected | **T** | extension + MIME validation, magic-byte sniffing of PE/script/HTML files; post-upload check **I** |
| 5 | Oversized uploads rejected | **T** (declared size → 413) / **I** (stream cut-off in local PUT) | |
| 6 | Unauthorized users cannot obtain signed URLs | **T** (mocked) | 404 for another org; token tamper/expiry/traversal tests pass |
| 7 | Malformed payloads rejected | **T** | strict schemas, `$ne` injection, bad ids, pagination cap, mass-assignment keys, malformed JSON |
| 8 | Rate limits work | **T** (login: 21st+ request → 429) / **I** (upload, AI) | |
| 9 | Gemini keys absent from frontend and Android | **T** | source and built bundle scanned; Android sources scanned |
| 10 | Secrets not committed | **T** | `npm run scan:secrets` clean |
| 11 | Deleted recordings inaccessible, signed URLs fail | **I** | deletes storage object + rows; e2e test written, skipped |
| 12 | Failed jobs do not expose private data | **T** (error text sanitised, classified) / **I** | stored `error` strings are generic |
| 13 | DB and storage not publicly exposed | **D** | depends on Atlas IP list, bucket policy |
| 14 | Production errors reveal no stack/secrets | **T** | 500 responses checked; debug text appears only when `NODE_ENV=development` |
| 15 | Backup restoration documented and tested | **Documented only** | never exercised |

Also checked: `npm audit` 0 vulnerabilities (all three packages); CORS rejects unlisted origins; security headers present; CSRF header enforced on cookie endpoints.

Not tested: penetration testing, load testing, malware upload, Android device behaviour, WAF rules, TLS configuration of hosts.
