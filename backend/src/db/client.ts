import { Pool as NeonPool } from '@neondatabase/serverless';
import { drizzle as drizzleNeon } from 'drizzle-orm/neon-serverless';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import pg from 'pg';
import * as schema from './schema.js';

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

export interface DbHandle {
  db: Database;
  close: () => Promise<void>;
}

/** Neon hosts use the Neon serverless driver; anything else (local Postgres) uses node-postgres. */
export function isNeonUrl(url: string): boolean {
  return new URL(url).hostname.endsWith('.neon.tech');
}

export function createDb(url: string): DbHandle {
  if (isNeonUrl(url)) {
    // WebSocket pool: supports interactive transactions. Node 24 has a global WebSocket.
    const pool = new NeonPool({ connectionString: url });
    return { db: drizzleNeon({ client: pool, schema }), close: () => pool.end() };
  }
  const pool = new pg.Pool({ connectionString: url, max: 10 });
  return { db: drizzlePg({ client: pool, schema }), close: () => pool.end() };
}

/** Either the database or an open transaction. */
export type DbExecutor = Pick<Database, 'select' | 'insert' | 'update' | 'delete' | 'execute'>;
