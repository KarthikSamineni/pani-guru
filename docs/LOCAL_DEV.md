# Local development notes

## Test account (local database only)

Created through the UI during development on `localhost`. Never use in production.

| Field | Value |
|---|---|
| Email | `dev@pani-guru.test` |
| Password | `dev-password-123` |

## Local Postgres used during development

A throwaway cluster on port 5544 with trust auth:

- `pani_guru` — development database (`backend/.env`)
- `pani_guru_test` — e2e tests (recreated on every `npm run test:e2e`)
