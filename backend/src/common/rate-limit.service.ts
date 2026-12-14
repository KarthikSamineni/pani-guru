import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { InjectDb } from '../db/database.module.js';
import { authRateLimits } from '../db/schema.js';
import { Clock } from './clock.js';

/** Fixed-window rate limiter backed by Postgres (works across serverless instances). */
@Injectable()
export class RateLimitService {
  constructor(
    @InjectDb() private readonly db: Database,
    private readonly clock: Clock,
  ) {}

  async hit(key: string, limit: number, windowSeconds: number): Promise<void> {
    const now = this.clock.now();
    const windowStartCutoff = new Date(now.getTime() - windowSeconds * 1000);
    const [row] = await this.db
      .insert(authRateLimits)
      .values({ key, windowStart: now, count: 1 })
      .onConflictDoUpdate({
        target: authRateLimits.key,
        set: {
          count: sql`case when ${authRateLimits.windowStart} < ${windowStartCutoff} then 1 else ${authRateLimits.count} + 1 end`,
          windowStart: sql`case when ${authRateLimits.windowStart} < ${windowStartCutoff} then ${now} else ${authRateLimits.windowStart} end`,
        },
      })
      .returning({ count: authRateLimits.count });

    if (row && row.count > limit) {
      throw new HttpException(
        { statusCode: 429, error: 'Too Many Requests', message: 'Too many attempts. Please wait a few minutes and try again.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
