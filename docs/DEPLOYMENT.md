# Deployment

Topology: two **Vercel** projects from this one repo, plus **Neon** for PostgreSQL.

```
Browser ──> Vercel project "frontend" (Next.js, root: frontend/)
              └─ /api/*  rewrite ──> Vercel project "backend" (NestJS as Vercel Functions, root: backend/)
                                        └─> Neon PostgreSQL (pooled connection)
```

The browser only talks to the frontend origin, so auth cookies are first-party.

## Why serverless works for this app

- No background workers: daily activities are generated on demand when a date is opened (rolling 90-day window).
- Timers are computed from server-side timestamps stored in the database, not from a running process.
- No in-memory state is relied on. Auth rate limiting is stored in PostgreSQL, because each request may hit a different function instance.
- The Neon serverless driver is designed for short-lived functions; `DATABASE_URL` uses Neon's pooler.

## Environment variables

### Backend project (`backend/`)

| Variable | Required | Notes |
|---|---|---|
| `NODE_ENV` | **do not set** | The app uses `production` on Vercel by itself. Setting it as a project variable makes `npm install` skip dev dependencies, so the build fails (`nest` not found). |
| `DATABASE_URL` | yes | Neon **pooled** connection string (`…-pooler…neon.tech…?sslmode=require`) |
| `DATABASE_URL_DIRECT` | local shell only | Neon **direct** connection string, used only by migrations, which run from your machine. Not needed in Vercel. |
| `JWT_ACCESS_SECRET` | yes | ≥ 32 random chars |
| `JWT_REFRESH_SECRET` | yes | ≥ 32 random chars, different from the access secret |
| `FRONTEND_URL` | yes | Comma-separated allowed origins, e.g. `https://pani-guru.vercel.app`. The first one is used in password-reset links. |
| `RESEND_API_KEY` | optional | Sends password-reset emails via Resend. Without it, reset links are only written to the function log. |
| `MAIL_FROM` | with Resend | Verified sender, e.g. `Pani Guru <no-reply@yourdomain.com>` |
| `GENERATION_WINDOW_DAYS` | optional | Days ahead regular activities are generated (7–366, default 90) |

`PORT` is not used on Vercel.

Generate a secret: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`

The app validates these at startup and refuses to start if any is missing or invalid.

### Frontend project (`frontend/`)

| Variable | Required | Notes |
|---|---|---|
| `BACKEND_URL` | yes | Backend project URL, e.g. `https://pani-guru-api.vercel.app`. Server-side only. |
| `NEXT_PUBLIC_API_URL` | no | Defaults to `/api`. Keep it so requests go through the rewrite. |

Never put secrets in `NEXT_PUBLIC_*` variables.

## Database driver

`backend/src/db/client.ts` uses the Neon serverless driver (WebSocket pool, supports transactions) when the host ends in `.neon.tech`, and `node-postgres` otherwise (local development).

## Migrations

Applied as an explicit step, never on app boot:

```bash
cd backend && npm run build && npm run db:migrate
```

Run against production (with `DATABASE_URL_DIRECT` set) before promoting a deploy that includes schema changes.

## Health check

`GET /health` → `200 {"data":{"status":"ok","database":"up"}}`, or `503` if the database is unreachable. Used for post-deploy smoke testing.

## Step by step

1. **Neon**: create a project (region near your users, e.g. AWS ap-south-1 for India). Copy two connection strings from *Connect*: **pooled** (host contains `-pooler`) and **direct**.
2. **Migrate** from your machine:
   ```powershell
   cd backend
   npm ci
   npm run build
   $env:DATABASE_URL_DIRECT = "<direct string>"
   npm run db:migrate
   Remove-Item Env:DATABASE_URL_DIRECT
   ```
3. **Push the repo to GitHub** (Vercel imports from Git).
4. **Vercel — backend project**: *Add New → Project*, import the repo, **Root Directory `backend`**. Framework preset is detected as NestJS (entry `src/main.ts`). Add the backend variables above (no `NODE_ENV`; pooled `DATABASE_URL`, two fresh JWT secrets; `FRONTEND_URL` can be a placeholder for now). Deploy, then open `https://<backend>.vercel.app/health`.
5. **Vercel — frontend project**: import the same repo again, **Root Directory `frontend`** (Next.js detected). Set `BACKEND_URL=https://<backend>.vercel.app`. Deploy.
6. Set the backend's `FRONTEND_URL` to the frontend URL (plus any custom domain) and redeploy the backend.
7. **Smoke test**: register, add a regular activity, open tomorrow, start/stop a timer, open Reports, export CSV, log out/in.

Node version: both `package.json` files pin `engines.node` 24.x, which Vercel honours.

## Check after first deploy: client IP for rate limits

Auth rate limits key on `req.ip` (Express `trust proxy = 1`). Behind the frontend rewrite, confirm the backend sees each visitor's own IP, not one shared Vercel address (log `req.ip` on a login, or try two networks). If every request shows the same IP, registration would hit its 10/hour limit for everyone: switch the key to Vercel's `x-vercel-forwarded-for` / `x-real-ip` header in `backend/src/common/rate-limit.service.ts` callers.

## If zero-config NestJS detection fails

Builds and all tests pass locally with NestJS 12 (ESM). Vercel's NestJS preset was not exercised against a real deployment yet. If the backend deploy fails to boot, add `backend/api/index.ts` that creates the Nest app once, calls `configureApp(app)` and `app.init()`, and exports `app.getHttpAdapter().getInstance()` as the default handler, with a `vercel.json` rewrite of `/(.*)` to `/api`. Still Vercel-only.
