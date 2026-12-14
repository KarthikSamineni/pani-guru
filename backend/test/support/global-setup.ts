import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { join } from 'node:path';
import pg from 'pg';

/** Recreates the test database schema from migrations once per test run. */
export default async function setup(): Promise<void> {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('TEST_DATABASE_URL is not set');
  const pool = new pg.Pool({ connectionString: url });
  try {
    await pool.query('drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;');
    await migrate(drizzle({ client: pool }), {
      migrationsFolder: join(import.meta.dirname, '..', '..', 'drizzle'),
    });
  } finally {
    await pool.end();
  }
}
