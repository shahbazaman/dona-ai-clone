# Reference Inventory

Reference application: Dona AI / Voice Insights (`app.dona.ai.in`), inspected only through files you saved.
Nothing in this project is copied code, logos or branding. Layout, behaviour and design tokens are used as a specification.

## 1. Evidence quality (read this first)

| Batch | Files | Quality |
|---|---|---|
| A. "Save as" HTML (`Dona_AI___Voice_Insights_<page>.html`) | 25 | **Unusable for page content.** Pre-hydration Next.js shells; every file embeds a `404: This page could not be found.` payload. Only the sidebar/header of two pages (Org Profile, billing) rendered. 6 are byte-identical duplicates of others. Used only for the route list. |
| B. SingleFile captures (`..._12_2_2026_10_*.html`) | 26 | **Good.** Rendered DOM, inlined CSS (about 90-210 KB each), inlined fonts and images. Primary evidence. |
| C. Screenshot `1796229638212_image.png` | 1 | Call Detail page, light mode, full layout. |

Not available anywhere: JavaScript behaviour, API request/response shapes, dark-mode tokens (every capture was taken in light mode), mobile-viewport renders, the bell/notification panel, the sparkle icon action, hover/focus states.

## 2. Captures and the page each one shows

| Capture time | Page | Route (from sidebar links) | Notes |
|---|---|---|---|
| 10:00:52 | Dashboard | /dashboard | Period + Agent filters, stat cards, score rings, charts, sentiment, agent table |
| 10:01:10 | Call Log | /calls | Filter bar, 110 calls, 10-column table |
| 10:01:22 + screenshot | Call Detail | /calls/:id | Info card, analysis rings, recording player, summary, transcript |
| 10:01:29 | Upload | /upload | Drop zone + 3 optional fields |
| 10:01:43, 10:08:52 | MCP Setup | /integrations/mcp | Server URL, client tabs, connected clients, tool list |
| 10:01:52, 10:02:15 | Templates (list) | /admin/core/templates | 3 templates. The two files are the same page. |
| 10:02:06 | Template edit | (inline editor) | Edit / Split / Preview, "Update", 2769-char instruction text |
| 10:09:05 | Template new | (inline editor) | Same editor, "Create", 0 chars |
| 10:02:22 | Settings | /admin/settings | Demo Mode toggle, Queue Configuration |
| 10:02:29 | Integration (empty state) | /integration | |
| 10:02:37 | Integration (list) | /integration | Endpoint URL, table, curl documentation |
| 10:07:59 | Integration, New Integration modal | /integration | Name, Client ID, Description |
| 10:02:46 | Queue | /admin/queue | 4 counters, config, items table |
| 10:03:01 | Users | /admin/users | |
| 10:03:16, 10:04:34 | Edit user | /admin/users/:id | Different hashes, equal text |
| 10:09:27 | Users, Add user modal | /admin/users | Invite / set password, role, device licence |
| 10:03:24 | User Groups | /admin/user-groups | |
| 10:09:37 | User Groups, New Group modal | /admin/user-groups | |
| 10:03:31 | Privileges (list) | /admin/privileges | |
| 10:04:16 | Privileges (edit) | /admin/privileges/:id | Grant All / Revoke All |
| 10:03:38 | Billing | /billing | Plans / Invoices / Receipts tabs |
| 10:03:48 | Org Profile | /org-profile | |
| 10:03:58 | Profile | /profile | Details, password, API keys |

## 3. Shared shell (confirmed)

- **Desktop sidebar** `hidden md:flex`, fixed left, `h-dvh`, `bg-sidebar`, right border, about 240 px wide, collapsible (chevron at top).
  Groups: *(top)* Dashboard, Call Log, Upload, MCP Setup; **CORE** Templates; **ADMIN** Settings, Integration, Queue; **USERS** Users, User Groups, Privileges; **ORGANIZATION** Billing, Org Profile. Footer: avatar + name + role (links to /profile), Sign out.
- **Header** 64 px: page title left; right: plan pill ("Pro (317 days left)"), bell, sparkle icon, avatar.
- **Mobile**: bottom bar Dashboard / Calls / Upload / More (from the earlier shell only; not re-verified).
- **Logo**: light and dark variants plus a square symbol. Replaced by configurable branding.

## 4. Design specification (from inlined CSS, light mode, verified)

| Token | Value |
|---|---|
| background | #f4f5f7 |
| foreground | #050609 |
| card | #ffffff |
| primary / ring | #7c49e3 (violet) |
| primary-foreground | #fcfcfc |
| muted / secondary | #e6e8eb |
| muted-foreground | #66696f |
| accent | #e5e3ec |
| destructive | #ee343b |
| border | #d6d7db |
| sidebar / sidebar-accent / sidebar-border | #f0f2f4 / #e3e4e9 / #d6d7db |
| radius | .75rem |
| Fonts | Inter (variable) and Geist Mono |
| Text scale | xs .75rem, sm .875rem, lg 1.125rem, xl 1.25rem, 2xl 1.5rem, 3xl 1.875rem |
| Section labels | uppercase, letter-spacing .08em |
| Status colours in use | emerald (positive / active / completed), blue, amber (highlight stars) |

**Assumed (not observed):** the entire dark palette.

## 5. Per-page components

**Dashboard.** Period segmented filter (All time, Today, Yesterday, Last 7 days, Last 30 days, Custom). Agent select. Stat cards: Total Calls (+"unique numbers"), Unique Contacts, Incoming, Outgoing, Talk Time (h:mm). "Average Quality Scores" with its own period filter, two instances (Last 30 Days, Last 7 Days), each with three rings: Professional Quality, Customer Happiness, Service Quality. "Calls Over Time" and "Quality Scores Over Time" charts ("Drag to zoom in"). Sentiment Distribution. Agent Performance table (Agent, Calls, Duration, Prof., Happiness, Service).

**Call Log.** Filters button, "N calls", table: Agent, Contact, Phone, Type (In/Out pill), Duration, Date, Analysis, Sentiment, Prof., Happiness, Service. Rows without analysis show dashes.

**Call Detail.** Back, Prev/Next, History, Delete. Cards: Call Information (Agent, Contact, Phone, Type, Duration, Date, Call Status); Analysis (three rings); Recording (progress bar, play, time, speed select, volume); summary column (Sentiment badge, summary paragraph, Action Items, Key Highlights with star icons, Keywords chips, Topics chips); Transcript (chat bubbles, speaker name above each bubble, "Sync" toggle).

**Upload.** Drop zone ("MP3, WAV, M4A, OGG, max 500 MB, long recordings are analysed in parts"), optional Agent ID, Phone Number, Call Date & Time (defaults to now), Upload Recording button.

**Templates.** Table (Name, Description, Default, Status, Actions), Load Samples, New Template. Editor with Edit/Split/Preview, markdown preview, character counter, "Enhancement Instructions added on top of system base".

**Settings.** Demo Mode toggle; Queue Configuration (Max calls / min, Interval (s), Max retries), Save.

**Integration.** Endpoint URL with copy, explanatory text, table (Name, Client ID, Credential, Mapping, Status, Created, Actions), Documentation with curl example, New Integration modal. Credentials masked (`••••••xxxx`), each with its own header name.

**MCP Setup.** Server URL + Copy, three trust badges, client tabs (Claude, Claude Code, Cursor / VS Code, Anything else) with numbered steps, Connected clients (revocable), tool list (list_calls, get_call, get_call_insights, get_dashboard_stats, search_calls, get_agent_performance).

**Queue.** Counters Pending / Processing / Failed / Completed, config (Max / min, Interval, Max retries), Reprocess Failed, auto-refresh 10 s, items table (Reference, Status, Retries, Error, Created).

**Users / Add user / Edit user.** Table (Name, Email, Role, Status, Privileges, Actions). Invite by email or set a password; Role User/Admin; Device licence dropdown (for mobile sync). Edit: Basic info, make member, set password, send reset, per-privilege checkboxes.

**User Groups.** Table (Name, Description, Template, Members, Status, Actions); New Group (Name, Description, Prompt Template).

**Privileges.** List per user; edit page with Grant All / Revoke All, groups Call Access (Delete Calls, View All Calls), Content (Manage Templates), System (Manage API Keys, Manage Gemini Keys, Manage Queue, ...).

**Billing.** Org header, plan banner, tabs Plans/Invoices/Receipts, seats, Monthly/Annual toggle, plan cards, coupon "Apply", Subscribe.

**Org Profile.** Organization name, address 1/2, city, state, ZIP, country, email, contact number, tax ID, time zone search.

**Profile.** Full name, email, phone, new password, Save; API Keys list with New Key, Active badge.

## 6. Unverified or missing

Dark palette; mobile layout; notification panel; sparkle icon; Filters panel contents; Custom date range picker; chart implementation (drag to zoom); Invoices/Receipts tab content; Connected clients row layout; full Privileges list; error and loading states; login / password-reset screens (never captured, so auth pages are original designs); how a template is merged into the system prompt.

## 7. Implementation status

See `/IMPLEMENTATION_STATUS.md` (single source of truth).
