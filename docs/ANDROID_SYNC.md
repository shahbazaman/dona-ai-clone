# Android sync

Flow: choose folder (Storage Access Framework, read-only, persisted permission) → WorkManager scans (depth ≤ 3) → Room records new files → SHA-256 → `POST /mobile/sync/init` (409 = already uploaded) → stream to the signed URL → `POST /mobile/sync/complete` → server queues AI processing, same pipeline as the website.

- **Permissions**: INTERNET, ACCESS_NETWORK_STATE, optional POST_NOTIFICATIONS. No call log, contacts, phone state, microphone or all-files access.
- **Credentials**: password used once; the device keeps only its revocable token, encrypted with an Android-Keystore AES-GCM key. Revoke on the website (Devices) or by disabling the user.
- **Privacy defaults**: only files newer than the moment the folder was chosen are uploaded unless the user ticks "also upload existing"; Wi-Fi only by default; consent screen first.
- **Transport**: HTTPS only (`network_security_config` + code check), platform certificate validation. Pinning is deliberately not enabled: without a rotation plan it can lock users out.
- **Duplicates**: local hash lookup + server checksum check. Interrupted uploads resume.
- **Limits**: the app can only sync recordings that Android and the manufacturer expose. It does **not** record calls and cannot bypass restrictions. Recent Android versions restrict apps from recording calls, so many phones only expose files saved by the manufacturer's own dialer, if at all.
- Formats the server rejects (AMR, 3GP, Opus) are listed as "skipped".

Manufacturer folder hints are suggestions and were **not verified on devices**: Samsung (Recordings/Call), Xiaomi/Redmi (MIUI/sound_recorder/call_rec), Vivo (Record/Call), Oppo/Realme (Music/Recordings/Call Recordings), OnePlus (Recordings/Call Recordings).

Status: source complete, **never compiled or run**. Unit tests (`SyncLogicTest`) cover filters, retry limit, HTTPS enforcement, duplicate parsing and API headers. Instrumented tests for login, folder selection and detection need a device.
