/**
 * Applies pending Drizzle migrations. Run as a controlled deploy step
 * (`npm run db:migrate`), never automatically on app boot.
 * Uses DATABASE_URL_DIRECT when set (Neon: unpooled endpoint), else DATABASE_URL.
 */
import { migrate as migrateNeon } from 'drizzle-orm/neon-serverless/migrator';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import { drizzle as drizzleNeon } from 'drizzle-orm/neon-serverless';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { Pool as NeonPool } from '@neondatabase/serverless';
import pg from 'pg';
import { join } from 'node:path';
import { isNeonUrl } from './client.js';

const url = process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}
const migrationsFolder = join(import.meta.dirname, '..', '..', 'drizzle');

if (isNeonUrl(url)) {
  const pool = new NeonPool({ connectionString: url });
  await migrateNeon(drizzleNeon({ client: pool }), { migrationsFolder });
  await pool.end();
} else {
  const pool = new pg.Pool({ connectionString: url });
  await migratePg(drizzlePg({ client: pool }), { migrationsFolder });
  await pool.end();
}
console.log('Migrations applied');
