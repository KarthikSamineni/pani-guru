# Decisions & Assumptions

Where the requirements were ambiguous or conflicted, the simplest choice that keeps the intended behaviour was taken.

| # | Topic | Decision |
|---|---|---|
| 1 | Cross-site cookies | Next.js rewrites `/api/*` to the backend, so the browser sees one origin and auth cookies are first-party. |
| 2 | NestJS 12 is ESM-only | Backend is ESM (`"type": "module"`, `.js` import suffixes). Tests use **Vitest** (the NestJS 12 default) instead of Jest; Supertest for API tests. |
| 3 | Backend linter | **oxlint** (NestJS 12 scaffold default, type-aware). Frontend uses ESLint (`eslint-config-next`). |
| 4 | TypeScript versions | As specified: 6.0.3 backend, 5.9.3 frontend. |
| 5 | Local database | Neon driver needs a Neon endpoint, so local/dev uses `node-postgres` automatically for non-Neon URLs. Same Drizzle API. |
| 6 | Manual time entries | Stored as `activity_time_sessions` rows with `source = 'MANUAL'`, so actual time is always a sum of sessions and every adjustment is recorded. |
| 7 | Pause/resume | Pause closes the running session; resume opens a new one. Paused time is never stored as active time. |
| 8 | Repeat days | ISO weekdays 1–7 (Mon–Sun) in `repeat_days`. |
| 9 | Midnight-crossing activities | Stored on the start date with `end_time < start_time`. Reports attribute all of an activity's time to its scheduled date (the date it belongs to), not split by the calendar day each session ran. The next day's view shows the after-midnight part as a "Continues from …" card (timer and done controls only), excluded from that day's totals. |
| 10 | Generation | Rolling 90-day window + on-demand fill when a date is opened. No cron job required. |
| 11 | Extra settings | `default_dashboard_date` (`TODAY`/`LAST_VIEWED`) and `reminder_minutes_before` added to `user_settings`. |
| 12 | Journal | Added `overall_satisfaction` (1–5) for the "overall satisfaction" field in §13.3. |
| 13 | Hosting | **Vercel only** (replaces Render from spec §2.5/§21.2). Backend runs as Vercel Functions in its own Vercel project. Chosen for: no free-tier sleep, one platform, preview deploys. Trade-offs: no always-on process (none needed), no in-memory state. |
| 14 | Auth rate limiting | Stored in PostgreSQL (not in memory) so limits hold across serverless instances. |
| 15 | Completion % | `completed / (total − cancelled)`. Cancelled activities are excluded from completion and from planned time; skipped ones count against completion. A day with nothing scheduled is left out of averages, best and lowest day. |
| 16 | Editing a regular activity | Two choices: **upcoming days you haven't changed** (default) or **only days not yet scheduled**. "Unchanged" = pending, not edited, not deleted, today or later, no tracked time. Completed, skipped, edited and past days are never changed. Deactivating removes unchanged upcoming days and keeps the rest. |
| 17 | Report periods | Range and monthly stats stop at today (future days are not counted as missed). |
| 18 | Correcting actual time | "Mark as completed" with a different total adds a signed `MANUAL` session for the difference, so the audit trail stays intact. Only manual sessions may be negative. |
| 19 | Refresh tokens | Rotating opaque tokens grouped in families. Re-using a rotated token within 30 s (parallel tabs) is allowed; later re-use revokes the whole family. Logout and password reset revoke the family/all tokens with no grace. |
| 20 | Frontend tests | **Vitest + Testing Library** for units/components; **Playwright** (local Microsoft Edge channel, no browser download) for browser scenarios. SRS scenario 3 needs a controllable server clock, so it is covered by the backend API e2e suite instead of the browser suite. |
| 21 | Category chart | Ranked horizontal bars instead of a donut (easier to compare; category colour is a dot beside the name, so meaning never relies on colour alone). Every chart has a table view. |
| 22 | Backend entry on Vercel | Vercel's zero-config NestJS detection uses `backend/src/main.ts`; no custom wrapper. Migrations are never run on boot or during the build. |
| 23 | Activities without a time | Start and end time are optional (both or neither, enforced by a DB check). Untimed activities show in an "Anytime" section, count toward completion with 0 planned minutes, skip overlap checks, reminders and "completed outside schedule", and can get a time later ("Add time"). Regular activities can be untimed too; each generated day can then get its own time. |
| 24 | Weekdays repeat | Monday–Friday is the "Monday to Friday" option of the Repeat dropdown (`WEEKDAYS`); a separate checkbox was tried and removed on request. |
| 25 | Visual design | "Vibrant Horizon" style guide: tokens in `frontend/app/globals.css` (`@theme` scales for primary purple, neutrals, secondary blue, green, orange, coral, pink; `surface` utility for cards). Inter font, Lucide icons via `components/ui/icons.tsx`. Neutral 500 is darkened slightly from the guide's #7B8195 to keep 4.5:1 text contrast. |
| 26 | Light by default | The guide asks to avoid dark themes, so **light** is now the default theme (DB default + existing `system` values moved to `light`). Dark mode is kept as an opt-in setting rather than removed, since it is an SRS feature. |
| 27 | Date and time pickers | Custom calendar (Monday-first, keyboard accessible) replaces native date inputs. Custom time selects replace native time inputs, because native ones follow the browser locale; every displayed time now follows the 12 h / 24 h setting. CSV export keeps 24 h `HH:MM` (machine-readable). |
| 28 | Load regular activities | Button on the dashboard and schedule (today or later): adds missing regular activities for the day and restores ones removed from it. Edited, completed or skipped days are never touched. |
| 29 | Deleting regular activities | Only inactive ones can be deleted permanently. Past and changed days stay as one-off activities (FK `on delete set null`); its activity report goes away. |
| 30 | Security upgrade | `next` 16.3.4 → 16.4.6 (critical advisory) and NestJS core packages 12.0.1 → 12.6.3 (high, via multer). Differs from the SRS version table on purpose; approved before go-live. |
| 31 | `listen()` is not awaited in `main.ts` | Vercel captures the server by replacing `http.Server.listen` with a stub that never reports "listening". A top-level `await app.listen()` hung every request. The app is initialised first, then `listen()` is called without waiting. |
