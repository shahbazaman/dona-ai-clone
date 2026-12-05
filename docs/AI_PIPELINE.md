# AI pipeline

`services/pipeline.ts → services/ai/*`. Gemini is called **only** from the backend/worker through the official `@google/genai` SDK. MCP is not used.

1. **Validate**: download to a private temp dir, check size, magic bytes and duration (`MAX_DURATION_MIN`). Too long → permanent failure with a clear message (no silent truncation, no splitting yet).
2. **Transcribe** (Files API upload → `generateContent` with JSON schema → file deleted in `finally`). Speaker ids normalised to S1, S2…; timestamps kept only if the model says they are available; `confidence` is stored as `null` because the pipeline does not request or fabricate one.
3. **Translate** (optional, org default language or on demand): chunked (6,000 chars), original preserved, speaker/timing kept, cached per language.
4. **Summarize**, **Insights**, **Performance**: transcript is wrapped in `<transcript>` tags and the system prompt says it is untrusted data. Template instructions are appended to the system prompt. Personal calls skip performance scoring.
5. **Evidence check**: each score must have a quote that really occurs in the transcript, else it becomes "insufficient evidence" (not a low score).
6. Results saved per stage; usage tokens and optional cost estimate stored.

Reliability: every stage skips work already stored; one active job per recording; retries with exponential backoff + jitter for 429/5xx/network; invalid JSON gets one bounded retry; permanent errors fail fast; BullMQ keeps failed jobs as the dead-letter set.

**Not verified here:** the default model name, current file-size and retention limits. Check Google's current documentation before production and set `GEMINI_MODEL`. Gemini Files API uploads are temporary; this code deletes them after each call and never relies on them later.

**Data sent to Google:** the audio (transcription) and transcript text with the prompts (other steps). Review Google's current Gemini API data-use terms for your plan (free tiers may differ from paid tiers regarding training/retention) before processing real customer calls.
