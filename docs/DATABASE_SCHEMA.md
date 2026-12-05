# Database (MongoDB, via Mongoose)

Every tenant document carries `organizationId` (indexed). Audio is **never** stored in MongoDB; only `storageKey` (server-generated `org/<orgId>/<year>/<uuid>`).

| Collection | Key fields | Indexes |
|---|---|---|
| organizations | name, slug (unique), subscriptionPlan, trialEndsAt, profile{...}, settings{demoMode, queue, defaultTranslationLanguage, retentionDays, ...} | slug |
| users | name, email (unique), passwordHash, role, privileges[], status, organizationId, groupId, agentName, tokenVersion, failedLogins, lockUntil, resetTokenHash/ExpiresAt | email, organizationId |
| sessions | userId, tokenHash (unique), family, expiresAt (TTL), revokedAt | tokenHash, family, TTL |
| devices | userId, organizationId, deviceName, manufacturer, androidVersion, deviceTokenHash (unique), syncEnabled, revokedAt, lastSyncAt | tokenHash |
| devicelicences | organizationId, code (unique), userId, deviceId | code |
| recordings | organizationId, userId, deviceId, source, filename, mimeType, fileSize, duration, storageKey (unique), checksum, language, status, error, agentName, contactName, phoneNumber, direction, callDate, sentiment, scores{}, processing{}, retainUntil | (organizationId, checksum) unique among non-deleted · (organizationId, callDate) · status · checksum |
| transcripts | recordingId (unique), originalLanguage, fullText, segments[], speakers[], timestampsAvailable, confidence (null if unknown), model, usage | recordingId |
| translations | recordingId, targetLanguage, translatedSegments[], model | (recordingId, targetLanguage) unique |
| summaries | recordingId (unique), overview, keyPoints, customerRequirements, decisions, actionItems, followUpSuggestions, importantEvents, outcome, keyHighlights, keywords | recordingId |
| aianalyses | recordingId (unique), sentiment, customerIntent, topics, urgency, resolutionStatus, performanceScores[{dimension, score|null, reason, evidence[]}], headline, adminOverrides, reviewedBy, usage{tokens, estimatedCostUsd}, mock | recordingId |
| processingjobs | recordingId, jobType, idempotencyKey (unique), status, attempts, error, startedAt, completedAt, durationMs | idempotencyKey, status |
| templates, usergroups, integrations, apikeys | organizationId + fields; secrets stored as SHA-256 hashes | organizationId |
| auditlogs | organizationId, userId, action, target, ip, requestId, meta | organizationId |

Recording states: `uploaded → pending → processing → transcription_completed → translation_completed → analysis_completed → completed` or `failed`.
Pagination is capped at 100 rows. Deleting a recording hard-deletes its derived documents and the storage object.
