# Implementation Notes and Assumptions

## Evidence
See `REFERENCE_INVENTORY.md`. Only the SingleFile captures and one screenshot carried real content.

## Assumptions (not observed in the reference)
1. **Dark theme palette**: invented to match the light tokens. Replace in `frontend/src/index.css` if you capture the real one.
2. **Mobile layout**: bottom bar (Dashboard, Calls, Upload, More) was seen once in an unrendered shell; the rest is responsive CSS written from scratch.
3. **Auth pages, forgot/reset password**: never captured. Original simple design.
4. **Call analysis fields**: the three scores (Professional, Happiness, Service) map to AI dimensions through `deriveHeadline` (`services/ai/analysisServices.ts`). The reference's real formula is unknown.
5. **Template merging**: reference says instructions are "added on top of system base". Implemented as appended text to the system prompt of summary, insights and performance calls.
6. **Privilege keys**: `delete_calls`, `view_all_calls`, `manage_templates`, `manage_api_keys`, `manage_gemini_keys`, `manage_queue` follow the labels seen; `manage_integrations` and `manage_settings` were added. `manage_gemini_keys` has no editing function: AI keys live in server environment variables.
7. **Integration endpoint** accepts JSON with transcript text. The reference's header names and "Custom" mapping are unknown.
8. **Queue settings** (max/min, interval, retries): stored; retries are applied to new jobs; "max per minute" and "interval" are not wired into the BullMQ limiter (it uses fixed worker settings).
9. **Call "History" button**: implemented as "other calls with the same phone number".
10. **Sparkle icon** in the header was not implemented.
11. **Billing**: layout only. Prices and plan names are deliberately not copied.
12. **MCP page**: informational, with a visible notice that no MCP server exists.

## Branding
No logos, names, copy or code from the reference are used. Name and icon are configurable.
