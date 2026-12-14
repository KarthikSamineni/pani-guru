import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, eq, isNull, lt, or, sql } from 'drizzle-orm';
import { addDays, dateRange, maxDate } from '../common/dates.js';
import { occursOn } from '../common/schedule.js';
import type { Env } from '../config/env.js';
import type { Database, DbExecutor } from '../db/client.js';
import { InjectDb } from '../db/database.module.js';
import { dailyActivities, recurringActivities, type RecurringActivity } from '../db/schema.js';
import { UserTimeService } from '../users/user-time.service.js';

/**
 * Creates daily rows from recurring templates.
 *
 * Idempotent: rows are inserted with ON CONFLICT DO NOTHING on the unique
 * (recurring_activity_id, activity_date) index, so concurrent or repeated runs
 * never duplicate and never touch existing rows (completed, edited or deleted).
 * Only today and later dates are generated; history is never back-filled.
 */
@Injectable()
export class GenerationService {
  constructor(
    @InjectDb() private readonly db: Database,
    private readonly config: ConfigService<Env, true>,
    private readonly userTime: UserTimeService,
  ) {}

  get windowDays(): number {
    return this.config.get('GENERATION_WINDOW_DAYS', { infer: true });
  }

  /** Makes sure every active template has rows through `date` (and at least the rolling window). */
  async ensureThrough(userId: string, date: string, today?: string): Promise<void> {
    const t = today ?? (await this.userTime.of(userId)).today;
    const target = maxDate(date, addDays(t, this.windowDays));
    const stale = await this.db
      .select()
      .from(recurringActivities)
      .where(
        and(
          eq(recurringActivities.userId, userId),
          eq(recurringActivities.isActive, true),
          or(isNull(recurringActivities.generatedUntil), lt(recurringActivities.generatedUntil, target)),
        ),
      );
    for (const template of stale) {
      const from = template.generatedUntil ? maxDate(addDays(template.generatedUntil, 1), t) : t;
      await this.fill(this.db, template, from, target);
    }
  }

  /** Inserts missing occurrences of a template in [from, to] and advances generated_until. */
  async fill(exec: DbExecutor, template: RecurringActivity, from: string, to: string): Promise<void> {
    if (from <= to) {
      const rows = dateRange(from, to)
        .filter((d) => occursOn(template, d))
        .map((activityDate) => ({
          userId: template.userId,
          recurringActivityId: template.id,
          categoryId: template.categoryId,
          title: template.title,
          description: template.description,
          activityDate,
          startTime: template.startTime,
          endTime: template.endTime,
        }));
      for (let i = 0; i < rows.length; i += 500) {
        await exec
          .insert(dailyActivities)
          .values(rows.slice(i, i + 500))
          .onConflictDoNothing({ target: [dailyActivities.recurringActivityId, dailyActivities.activityDate] });
      }
    }
    await exec
      .update(recurringActivities)
      .set({
        generatedUntil: sql`greatest(coalesce(${recurringActivities.generatedUntil}, ${to}::date), ${to}::date)`,
      })
      .where(eq(recurringActivities.id, template.id));
  }
}
