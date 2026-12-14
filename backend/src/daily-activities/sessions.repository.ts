import { Injectable } from '@nestjs/common';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { Clock } from '../common/clock.js';
import type { DbExecutor } from '../db/client.js';
import { activityTimeSessions, type ActivityTimeSession } from '../db/schema.js';

/** Low-level time-session operations used by both timer and activity status changes. */
@Injectable()
export class SessionsRepository {
  constructor(private readonly clock: Clock) {}

  /** Closes the user's running session (optionally only for one activity). Returns it, if any. */
  async closeRunning(exec: DbExecutor, userId: string, dailyActivityId?: string): Promise<ActivityTimeSession | undefined> {
    const now = this.clock.now();
    const [closed] = await exec
      .update(activityTimeSessions)
      .set({
        endedAt: now,
        durationSeconds: sql`greatest(0, floor(extract(epoch from (${now}::timestamptz - ${activityTimeSessions.startedAt}))))::int`,
      })
      .where(
        and(
          eq(activityTimeSessions.userId, userId),
          isNull(activityTimeSessions.endedAt),
          ...(dailyActivityId ? [eq(activityTimeSessions.dailyActivityId, dailyActivityId)] : []),
        ),
      )
      .returning();
    return closed;
  }

  async findRunning(exec: DbExecutor, userId: string): Promise<ActivityTimeSession | undefined> {
    const [row] = await exec
      .select()
      .from(activityTimeSessions)
      .where(and(eq(activityTimeSessions.userId, userId), isNull(activityTimeSessions.endedAt)))
      .limit(1);
    return row;
  }
}
