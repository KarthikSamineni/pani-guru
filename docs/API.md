# API reference

Base path: the backend root (`http://localhost:4000` locally). The browser calls it through the frontend at `/api/*`.

**Conventions**

- JSON in, JSON out. Success bodies are wrapped: `{ "data": ... }` (CSV export is the exception).
- Errors: `{ statusCode, error, message, code?, details? }`. `message` is safe to show to users. Known `code`s: `EMAIL_TAKEN`, `STILL_ACTIVE`, `OVERLAP` (`details.overlaps[]`; resend with `confirmOverlap: true` to save anyway), `TIMER_RUNNING`, `ALREADY_RUNNING`, `NOT_STARTABLE`, `NOT_PAUSED`, `NOT_RUNNING`, `JOURNAL_EXISTS`.
- Auth: HttpOnly cookies `pg_at` (15-min access JWT) and `pg_rt` (30-day rotating refresh token). Every route needs auth except those marked *public*.
- Dates are `YYYY-MM-DD` in the user's time zone; times are `HH:MM` (24 h). An end time earlier than the start time means the activity ends the next day.
- `startTime`/`endTime` are optional: omit both (or send `null`) for an activity with no set time ("anytime", planned 0 min, never overlaps). Send both or neither (400 otherwise). On PATCH, `null` clears the time and omitting keeps it.
- Unknown body fields are rejected (400).

## Health

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | *public*. 200 when the database answers, else 503. |

## Auth (`/auth`)

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/register` | `name, email, password, timezone?` | *public*. Sets cookies. 10/hour per IP. |
| POST | `/login` | `email, password` | *public*. Sets cookies. Rate-limited per IP and per email. |
| POST | `/refresh` | — | *public*. Rotates the refresh cookie. |
| POST | `/logout` | — | *public*. Revokes the session family, clears cookies. |
| POST | `/forgot-password` | `email` | *public*. Always 200. Link valid 30 min. |
| POST | `/reset-password` | `token, password` | *public*. Signs out all sessions. |
| GET | `/me` | — | Current user. |

## Settings and categories

| Method | Path | Notes |
|---|---|---|
| GET / PATCH | `/settings` | `name, timezone, timeFormat (12h/24h), theme (light/dark/system), defaultDashboardDate (TODAY/LAST_VIEWED), notificationsEnabled, reminderMinutesBefore (0–120)` |
| GET | `/categories?includeInactive=true` | |
| POST | `/categories` | `name, color (#RRGGBB)` |
| PATCH | `/categories/:id` | `name?, color?, isActive?` |

## Regular (recurring) activities (`/recurring-activities`)

| Method | Path | Notes |
|---|---|---|
| GET | `/?includeInactive=true` | |
| GET | `/:id` | |
| POST | `/` | `title, categoryId, startTime, endTime, repeatType (DAILY/WEEKDAYS/WEEKENDS/CUSTOM), repeatDays? (ISO 1–7), activeFrom?, activeUntil?, description?, notes?, confirmOverlap?` |
| PATCH | `/:id` | Any create field plus `isActive?` and `applyTo` = `UPCOMING_UNTOUCHED` (default) or `FUTURE_ONLY` |
| DELETE | `/:id` | Deactivates; unchanged upcoming days are removed, history stays. |
| DELETE | `/:id/permanent` | Permanently deletes an **inactive** activity (409 `STILL_ACTIVE` otherwise). Days already on the schedule stay as one-off activities. |

## Daily activities (`/daily-activities`)

| Method | Path | Notes |
|---|---|---|
| GET | `/?date=YYYY-MM-DD` | Day view: `activities[]`, `carryOver[]` (previous day's activities running past midnight; context only, not in `summary`), `summary`, `today`, `serverNow`. Generates regular activities on demand. |
| POST | `/load-regular` | `date` (today or later) → `{ added, restored }`. Adds missing regular activities for that day and restores ones removed from it. |
| GET | `/search` | `q, categoryId, status, from, to, page, pageSize` → `{ items, total, page, pageSize }` |
| POST | `/` | One-off: `title, categoryId, activityDate, startTime, endTime, description?, notes?, confirmOverlap?` |
| PATCH | `/:id` | Edit/move this day only (`title, categoryId, startTime, endTime, description, notes, confirmOverlap`). |
| DELETE | `/:id` | Removes from this day (soft delete; the regular activity won't recreate it). |
| PATCH | `/:id/complete` | `actualMinutes?` — sets the total; the difference is stored as a manual adjustment. |
| PATCH | `/:id/skip` | `reason?` |
| PATCH | `/:id/cancel` · `/:id/reopen` | |

## Time tracking

| Method | Path | Notes |
|---|---|---|
| POST | `/daily-activities/:id/timer/start` · `pause` · `resume` · `stop` | One running timer per user. Stop returns the activity to *pending*; complete it separately. |
| POST | `/daily-activities/:id/time-entry` | Manual entry: `minutes (1–1440), startedAt?, note?` |
| GET | `/daily-activities/:id/time-sessions` | |
| PATCH / DELETE | `/time-sessions/:id` | Edit (`minutes?, note?`) or delete a closed session. |
| GET | `/time-tracking/active` | The running or paused activity, if any. |

## Reports (`/reports`)

| Method | Path | Query |
|---|---|---|
| GET | `/daily` | `date` |
| GET | `/weekly` · `/range` | `startDate, endDate` (max 366 days) |
| GET | `/monthly` | `month, year` |
| GET | `/category` | `startDate, endDate` |
| GET | `/activity/:recurringId` | |
| GET | `/export` | `type=csv&period=daily&date=…` / `period=weekly|range&startDate&endDate` / `period=monthly&month&year` — CSV download (formula-injection safe). |

## Journal (`/journals`)

| Method | Path | Notes |
|---|---|---|
| GET | `/:date` | `null` when none. |
| POST | `/` | `journalDate, wentWell?, improvements?, reminders?, tomorrowPriorities?, dailyRating?, energyLevel?, mood?, overallSatisfaction?` (ratings 1–5) |
| PATCH | `/:date` | Same fields. |
