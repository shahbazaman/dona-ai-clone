# Privacy and data handling

Not legal advice. Have a qualified lawyer review before launch, especially for call-recording consent rules, India's DPDP Act, GDPR/UK GDPR, sector rules and cross-border transfers. This project does **not** claim compliance with any of them.

## Data processed
Audio, transcripts (may contain personal and financial data), phone numbers, names, AI summaries and performance scores, account details, device metadata, audit logs.

## Flow
Uploader/Android → your API → your private bucket → **Google Gemini** (audio and text sent for processing) → your MongoDB. Agent performance scores are AI-generated assessments about people; show them as such and allow review (admin overrides exist).

## Controls
- Consent: uploads require an explicit "I am authorized" confirmation; Android shows a consent screen first; both state that third-party AI processes the data.
- Minimisation: no contacts/call-log access; Android uploads only the chosen folder and, by default, only new files.
- Deletion: a user with `delete_calls` can delete a call: audio, transcript, translations, summary, analysis and jobs are removed. Backups may retain copies until they expire.
- Retention: `retainUntil` is stored per recording from the organization's retention setting. **An automatic clean-up job is not implemented yet.**
- Not implemented: account deletion, data export, a published privacy policy/terms page (write your own and link it in the sign-up form).
- Logs exclude passwords, tokens, signed URLs and transcripts.

## To decide before launch
Which countries' callers are recorded; who may listen to or see scores; retention periods; whether Google's data-use terms for your Gemini plan are acceptable; breach-notification process; data-processing agreements with Atlas, storage, Redis, hosting and Google.
