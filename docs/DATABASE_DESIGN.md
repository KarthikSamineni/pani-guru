# Database Design

Source of truth: `backend/src/db/schema.ts`. Migrations: `backend/drizzle/`.

## Conventions

- UUID primary keys (`gen_random_uuid()`).
- Every user-owned table has `user_id` → `users.id` (`ON DELETE CASCADE`).
- Instants (`created_at`, `completion_time`, timer start/end) are `TIMESTAMPTZ` (UTC).
- Calendar dates (`activity_date`) are `DATE`; scheduled wall-clock times are `TIME`. Both are interpreted in the user's timezone.
- Enumerations are `VARCHAR` + `CHECK` constraints (easy to extend via migration).
- Schema changes only through `npm run db:generate` + `npm run db:migrate`.

## Tables

| Table | Purpose |
|---|---|
| `users` | Account. Email unique case-insensitively (`lower(email)` index). |
| `refresh_tokens` | Hashed refresh tokens, one per login session; rotated on refresh, revoked on logout. |
| `password_reset_tokens` | Hashed, single-use, expiring reset tokens. |
| `user_settings` | Timezone (default `Asia/Kolkata`), time format (`12h`/`24h`), theme, default dashboard date, reminders. |
| `categories` | Per-user categories with a `#RRGGBB` colour; deactivated, not deleted. Name unique per user. |
| `recurring_activities` | The regular schedule template. |
| `daily_activities` | One row per activity per date (generated or one-time). |
| `activity_time_sessions` | Timer and manual time entries. |
| `daily_journals` | One journal + rating per user per date. |

## Core rules and how the schema enforces them

**Recurring vs daily are separate.** A generated `daily_activities` row copies title, description, category and times from its template (a snapshot). Editing the template never touches existing rows unless the user explicitly chooses "apply to untouched future occurrences", and even then rows with `is_modified = true`, a non-`PENDING` status, or a past date are left alone.

**Idempotent generation.** Unique index `(recurring_activity_id, activity_date)`. Generation inserts with `ON CONFLICT DO NOTHING`, so running it twice cannot duplicate. Deleting an occurrence sets `is_deleted = true` (soft delete) so the row still blocks re-generation.

**Rolling window.** `recurring_activities.generated_until` records how far rows exist. Rows are generated up to N days ahead (default 90) and on demand when a user opens a date beyond the window.

**Repeat rules.** `repeat_type` ∈ `DAILY`, `WEEKDAYS` (Mon–Fri), `WEEKENDS`, `CUSTOM`. For `CUSTOM`, `repeat_days` is a JSON array of ISO weekdays (1 = Mon … 7 = Sun). `active_from` / `active_until` bound the date range.

**Midnight-crossing activities.** `end_time < start_time` means the activity ends the next day (e.g. Sleep 22:00–05:30). It belongs to `activity_date` (the start day). `start_time = end_time` is rejected.

**One running timer per user.** Partial unique index on `activity_time_sessions(user_id) WHERE ended_at IS NULL`. Pause closes the open session; resume opens a new one, so paused time is never counted. Actual time = sum of `duration_seconds` over a daily activity's sessions (`source` = `TIMER` or `MANUAL`).

**Deletes.** Categories and templates referenced by history use `ON DELETE RESTRICT` / `SET NULL`; the app deactivates instead of deleting.

## Indexes

`daily_activities`: `(user_id, activity_date)`, `activity_date`, `status`, `category_id`, `recurring_activity_id`, unique occurrence. Plus `user_id` indexes on all owned tables and `category_id` on templates.
