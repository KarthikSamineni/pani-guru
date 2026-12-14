# Pani Guru — Personal Daily Activity Tracker

Plan your regular day once, track what you actually do, and see where your time goes.

Monorepo:

| Folder | What | Stack |
|---|---|---|
| `backend/` | REST API | NestJS 12 (ESM), Drizzle ORM, PostgreSQL (Neon in prod), deployed as Vercel Functions |
| `frontend/` | Web app | Next.js 16 (App Router), React 19, Tailwind CSS 4 |
| `docs/` | Requirements, database design, deployment | |

Hosting: **Vercel only** (two projects: `frontend/` and `backend/`) + **Neon**. The browser only talks to the Next.js origin; `/api/*` is rewritten to the backend (see `frontend/next.config.ts`). This keeps auth cookies first-party.

## Prerequisites

- Node.js **24.20.0** (`.nvmrc`), npm 11
- PostgreSQL 14+ locally, or a Neon database

## Local setup

```bash
# 1. Backend
cd backend
cp .env.example .env          # set DATABASE_URL and generate the two JWT secrets
npm install
npm run db:migrate:dev        # build + apply migrations
npm run start:dev             # http://localhost:4000/health

# 2. Frontend (new terminal)
cd frontend
cp .env.example .env.local
npm install
npm run dev                   # http://localhost:3000
```

## Scripts

Backend (`backend/`):

| Script | Purpose |
|---|---|
| `start:dev` | Run with watch |
| `build` / `start:prod` | Production build / run |
| `typecheck`, `lint` | TypeScript, oxlint |
| `test`, `test:e2e` | Vitest unit tests / API tests (e2e needs a database) |
| `db:generate` | Create a migration from `src/db/schema.ts` changes |
| `db:migrate` | Apply migrations (uses `DATABASE_URL_DIRECT` if set) |

Frontend (`frontend/`): `dev`, `build`, `start`, `typecheck`, `lint`, `test` (Vitest), `test:e2e` (Playwright, uses local Microsoft Edge; starts both servers if not running).

## Test results (last run)

| Suite | Result |
|---|---|
| Backend unit (Vitest) | 21 passed |
| Backend API e2e (Vitest + Supertest, real Postgres) | 45 passed — covers all 5 SRS §20.3 scenarios |
| Frontend unit/component (Vitest + Testing Library) | 20 passed |
| Frontend browser e2e (Playwright) | 7 passed — SRS scenarios 1, 2, 4, 5 + activities without a time, load regular, permanent delete |
| Typecheck / lint / production builds | clean |

## Docs

- [Requirements](docs/REQUIREMENTS.md)
- [Database design](docs/DATABASE_DESIGN.md)
- [Deployment & environment variables](docs/DEPLOYMENT.md)
- [Decisions & assumptions](docs/DECISIONS.md)
- [API reference](docs/API.md)
- [Local development notes](docs/LOCAL_DEV.md)

## Status

- [x] Phase 1 — Project setup, schema, migrations, health check
- [x] Phase 2 — Authentication
- [x] Phase 3 — Recurring activities
- [x] Phase 4 — Daily schedule
- [x] Phase 5 — Time tracking
- [x] Phase 6 — Reports
- [x] Phase 7 — Journal, search, notifications, CSV, dark mode
- [x] Phase 8 — Testing & deployment config (deploy itself needs your Neon/Vercel accounts — see docs/DEPLOYMENT.md)
