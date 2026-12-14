import { Injectable } from '@nestjs/common';
import { and, asc, eq, sql, type SQL } from 'drizzle-orm';
import { Clock } from '../common/clock.js';
import { normalizeTimeOrNull, plannedMinutes } from '../common/dates.js';
import { notFound } from '../common/errors.js';
import type { Database, DbExecutor } from '../db/client.js';
import { InjectDb } from '../db/database.module.js';
import { activityTimeSessions, categories, dailyActivities, type ActivityStatus } from '../db/schema.js';

export type TimerState = 'RUNNING' | 'PAUSED' | 'IDLE';

export interface DailyActivityView {
  id: string;
  recurringActivityId: string | null;
  title: string;
  description: string | null;
  notes: string | null;
  category: { id: string; name: string; color: string };
  activityDate: string;
  /** Null when the activity has no set time yet. */
  startTime: string | null;
  endTime: string | null;
  plannedMinutes: number;
  status: ActivityStatus;
  isModified: boolean;
  completionTime: string | null;
  skipReason: string | null;
  /** Total tracked time, including the running session up to "now". */
  actualSeconds: number;
  timer: { state: TimerState; runningSince: string | null };
}

/** Builds activity views with tracked time. Shared by schedule, timer and report code. */
@Injectable()
export class ActivityQueryService {
  constructor(
    @InjectDb() private readonly db: Database,
    private readonly clock: Clock,
  ) {}

  async find(where: SQL | undefined, exec: DbExecutor = this.db): Promise<DailyActivityView[]> {
    const totals = exec
      .select({
        dailyActivityId: activityTimeSessions.dailyActivityId,
        closedSeconds: sql<number>`coalesce(sum(case when ${activityTimeSessions.endedAt} is not null then ${activityTimeSessions.durationSeconds} else 0 end), 0)::int`.as('closed_seconds'),
        runningSince: sql<Date | null>`max(case when ${activityTimeSessions.endedAt} is null then ${activityTimeSessions.startedAt} end)`.as('running_since'),
      })
      .from(activityTimeSessions)
      .groupBy(activityTimeSessions.dailyActivityId)
      .as('totals');

    const rows = await exec
      .select({
        a: dailyActivities,
        c: { id: categories.id, name: categories.name, color: categories.color },
        closedSeconds: totals.closedSeconds,
        runningSince: totals.runningSince,
      })
      .from(dailyActivities)
      .innerJoin(categories, eq(categories.id, dailyActivities.categoryId))
      .leftJoin(totals, eq(totals.dailyActivityId, dailyActivities.id))
      .where(where)
      .orderBy(asc(dailyActivities.activityDate), asc(dailyActivities.startTime), asc(dailyActivities.title));

    const now = this.clock.now().getTime();
    return rows.map(({ a, c, closedSeconds, runningSince }) => {
      const since = runningSince ? new Date(runningSince) : null;
      const running = since ? Math.max(0, Math.floor((now - since.getTime()) / 1000)) : 0;
      const state: TimerState = since ? 'RUNNING' : a.status === 'IN_PROGRESS' ? 'PAUSED' : 'IDLE';
      const start = normalizeTimeOrNull(a.startTime);
      const end = normalizeTimeOrNull(a.endTime);
      return {
        id: a.id,
        recurringActivityId: a.recurringActivityId,
        title: a.title,
        description: a.description,
        notes: a.notes,
        category: { ...c, color: c.color.toUpperCase() },
        activityDate: a.activityDate,
        startTime: start,
        endTime: end,
        plannedMinutes: plannedMinutes(start, end),
        status: a.status,
        isModified: a.isModified,
        completionTime: a.completionTime ? a.completionTime.toISOString() : null,
        skipReason: a.skipReason,
        actualSeconds: Math.max(0, (closedSeconds ?? 0) + running),
        timer: { state, runningSince: since ? since.toISOString() : null },
      };
    });
  }

  /** One activity owned by the user (not deleted), or 404. */
  async getOwned(userId: string, id: string, exec: DbExecutor = this.db): Promise<DailyActivityView> {
    const [view] = await this.find(
      and(eq(dailyActivities.id, id), eq(dailyActivities.userId, userId), eq(dailyActivities.isDeleted, false)),
      exec,
    );
    if (!view) throw notFound('Activity');
    return view;
  }
}
