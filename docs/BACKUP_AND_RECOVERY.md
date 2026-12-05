# Backup and recovery

**Status: documented, never tested in this build.** Test a restore into a separate environment before relying on it.

## Targets (suggested starting point)
RPO 24 h (metadata), RTO 4 h. Adjust to your business.

## MongoDB
- Atlas free (M0) has no continuous backup. Use scheduled exports: `mongodump --uri "$MONGODB_URI" --gzip --archive=dona-$(date +%F).gz` from a trusted machine, store encrypted off-site. Paid tiers offer automated backups and point-in-time restore.
- Restore drill: create a new empty cluster/database → `mongorestore --uri "$NEW_URI" --gzip --archive=dona-YYYY-MM-DD.gz` → point a staging API at it → sign in, open a call.

## Object storage
Enable versioning or replicate to a second private bucket (R2/B2 sync tools, `rclone sync`). Recordings are large: budget for it. Lifecycle rules should expire noncurrent versions and incomplete uploads.

## Redis
Treat as disposable. After loss, run **Queue → Reprocess Failed** and re-queue `pending` recordings (they are persisted in MongoDB).

## Configuration
Keep `.env.example` in Git; keep real values in a password manager or provider secret store. Record which provider holds which secret.

## Outage playbook
| Down | Effect | Action |
|---|---|---|
| MongoDB | API returns 500/503 on `/health/ready` | restore/failover; no data is held elsewhere |
| Storage | uploads/playback fail | switch bucket credentials to the replica |
| Redis / worker | uploads succeed, processing waits | restart worker; jobs resume (stored in Mongo) |
| Gemini | jobs retry then fail with `rate_limited`/`upstream` | wait, then Reprocess Failed; consider another model name |
| API host | site loads, API fails | redeploy from Git; stateless |
| Vercel | web unavailable; Android and API still work | redeploy |
