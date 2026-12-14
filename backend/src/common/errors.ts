import { ConflictException, NotFoundException } from '@nestjs/common';

/** Postgres error code of a (possibly Drizzle-wrapped) driver error. */
function pgError(err: unknown): { code?: string; constraint?: string } | undefined {
  let current: unknown = err;
  for (let i = 0; i < 3 && current && typeof current === 'object'; i++) {
    const e = current as { code?: unknown; constraint?: unknown; cause?: unknown };
    if (typeof e.code === 'string' && /^[0-9A-Z]{5}$/.test(e.code)) {
      return {
        code: e.code,
        constraint: typeof e.constraint === 'string' ? e.constraint : undefined,
      };
    }
    current = e.cause;
  }
  return undefined;
}

export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  const e = pgError(err);
  return e?.code === '23505' && (!constraint || e.constraint === constraint);
}

export function isForeignKeyViolation(err: unknown): boolean {
  return pgError(err)?.code === '23503';
}

/** 409 with a machine-readable code the frontend can react to. */
export class AppConflict extends ConflictException {
  constructor(code: string, message: string, details?: Record<string, unknown>) {
    super({ statusCode: 409, error: 'Conflict', code, message, details });
  }
}

export function notFound(what: string): NotFoundException {
  return new NotFoundException(`${what} not found`);
}
