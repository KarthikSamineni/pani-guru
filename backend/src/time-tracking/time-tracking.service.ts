import { BadRequestException, Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { Clock } from '../common/clock.js';
import { zonedToUtc } from '../common/dates.js';
import { AppConflict, isUniqueViolation, notFound } from '../common/errors.js';
import type { Database } from '../db/client.js';
import { InjectDb } from '../db/database.module.js';
import { activityTimeSessions, dailyActivities, type ActivityTimeSession } from '../db/schema.js';
import { ActivityQueryService, type DailyActivityView } from '../daily-activities/activity-query.service.js';
import { SessionsRepository } from '../daily-activities/sessions.repository.js';
import { UserTimeService } from '../users/user-time.service.js';
import type { TimeEntryDto, UpdateSessionDto } from './time-tracking.dto.js';

export interface SessionView {
  id: string;
  source: ActivityTimeSession['source'];
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  note: string | null;
}

export interface ActiveTimer {
  serverNow: string;
  activity: DailyActivityView | null;
}

const toView = (s: ActivityTimeSession): SessionView => ({
  id: s.id,
  source: s.source,
  startedAt: s.startedAt.toISOString(),
  endedAt: s.endedAt ? s.endedAt.toISOString() : null,
  durationSeconds: s.durationSeconds,
  note: s.note,
});

/**
 * Timers. All timestamps come from the server clock, so refreshing or closing
 * the browser never loses or resets time. One running session per user
 * (enforced by a partial unique index). Pause closes the running session and
 * resume opens a new one, so paused time is never counted.
 */
@Injectable()
export class TimeTrackingService {
  constructor(
    @InjectDb() private readonly db: Database,
    private readonly query: ActivityQueryService,
    private readonly sessions: SessionsRepository,
    private readonly userTime: UserTimeService,
    private readonly clock: Clock,
  ) {}

  async start(userId: string, id: string): Promise<DailyActivityView> {
    const activity = await this.query.getOwned(userId, id);
    if (activity.status !== 'PENDING' && activity.status !== 'IN_PROGRESS') {
      throw new AppConflict('NOT_STARTABLE', 'This activity is already closed. Reopen it to track more time.');
    }
    return this.openSession(userId, activity);
  }

  async resume(userId: string, id: string): Promise<DailyActivityView> {
    const activity = await this.query.getOwned(userId, id);
    if (activity.timer.state !== 'PAUSED') {
      throw new AppConflict('NOT_PAUSED', 'This timer is not paused.');
    }
    return this.openSession(userId, activity);
  }

  async pause(userId: string, id: string): Promise<DailyActivityView> {
    await this.query.getOwned(userId, id);
    const closed = await this.sessions.closeRunning(this.db, userId, id);
    if (!closed) throw new AppConflict('NOT_RUNNING', 'This timer is not running.');
    return this.query.getOwned(userId, id);
  }

  /** Stops tracking. The activity returns to PENDING (with its tracked time) unless completed. */
  async stop(userId: string, id: string): Promise<DailyActivityView> {
    const activity = await this.query.getOwned(userId, id);
    await this.db.transaction(async (tx) => {
      await this.sessions.closeRunning(tx, userId, id);
      if (activity.status === 'IN_PROGRESS') {
        await tx.update(dailyActivities).set({ status: 'PENDING' }).where(eq(dailyActivities.id, id));
      }
    });
    return this.query.getOwned(userId, id);
  }

  async addManual(userId: string, id: string, dto: TimeEntryDto): Promise<DailyActivityView> {
    const activity = await this.query.getOwned(userId, id);
    const { timezone } = await this.userTime.of(userId);
    // Default start: the scheduled start, or (no set time) so that the entry ends now.
    const startedAt = dto.startedAt
      ? new Date(dto.startedAt)
      : activity.startTime !== null
        ? zonedToUtc(activity.activityDate, activity.startTime, timezone)
        : new Date(this.clock.now().getTime() - dto.minutes * 60_000);
    await this.db.insert(activityTimeSessions).values({
      userId,
      dailyActivityId: id,
      source: 'MANUAL',
      startedAt,
      endedAt: new Date(startedAt.getTime() + dto.minutes * 60_000),
      durationSeconds: dto.minutes * 60,
      note: dto.note ?? null,
    });
    return this.query.getOwned(userId, id);
  }

  async list(userId: string, id: string): Promise<SessionView[]> {
    await this.query.getOwned(userId, id);
    const rows = await this.db
      .select()
      .from(activityTimeSessions)
      .where(and(eq(activityTimeSessions.dailyActivityId, id), eq(activityTimeSessions.userId, userId)))
      .orderBy(asc(activityTimeSessions.startedAt), asc(activityTimeSessions.createdAt));
    return rows.map(toView);
  }

  /** Corrects a finished session's duration or note. */
  async updateSession(userId: string, sessionId: string, dto: UpdateSessionDto): Promise<SessionView> {
    const session = await this.findClosedSession(userId, sessionId);
    const patch: Partial<typeof activityTimeSessions.$inferInsert> = {};
    if (dto.minutes !== undefined) {
      patch.durationSeconds = dto.minutes * 60;
      patch.endedAt = new Date(session.startedAt.getTime() + dto.minutes * 60_000);
    }
    if (dto.note !== undefined) patch.note = dto.note;
    if (Object.keys(patch).length === 0) return toView(session);
    const [row] = await this.db.update(activityTimeSessions).set(patch).where(eq(activityTimeSessions.id, sessionId)).returning();
    return toView(row);
  }

  async deleteSession(userId: string, sessionId: string): Promise<void> {
    await this.findClosedSession(userId, sessionId);
    await this.db.delete(activityTimeSessions).where(eq(activityTimeSessions.id, sessionId));
  }

  /** The user's running timer, if any (for the app-wide banner). */
  async active(userId: string): Promise<ActiveTimer> {
    const running = await this.sessions.findRunning(this.db, userId);
    const activity = running ? await this.query.getOwned(userId, running.dailyActivityId).catch(() => null) : null;
    return { serverNow: this.clock.now().toISOString(), activity };
  }

  private async openSession(userId: string, activity: DailyActivityView): Promise<DailyActivityView> {
    const running = await this.sessions.findRunning(this.db, userId);
    if (running) throw await this.runningConflict(userId, running.dailyActivityId, activity.id);
    try {
      await this.db.transaction(async (tx) => {
        await tx.insert(activityTimeSessions).values({
          userId,
          dailyActivityId: activity.id,
          source: 'TIMER',
          startedAt: this.clock.now(),
        });
        await tx.update(dailyActivities).set({ status: 'IN_PROGRESS' }).where(eq(dailyActivities.id, activity.id));
      });
    } catch (err) {
      // Lost a race with a parallel start: the unique index rejected the second timer.
      if (isUniqueViolation(err, 'time_sessions_one_running_per_user_uq')) {
        const now = await this.sessions.findRunning(this.db, userId);
        throw await this.runningConflict(userId, now?.dailyActivityId ?? '', activity.id);
      }
      throw err;
    }
    return this.query.getOwned(userId, activity.id);
  }

  private async runningConflict(userId: string, runningActivityId: string, requestedId: string): Promise<AppConflict> {
    if (runningActivityId === requestedId) {
      return new AppConflict('ALREADY_RUNNING', 'The timer for this activity is already running.');
    }
    const other = await this.query.getOwned(userId, runningActivityId).catch(() => null);
    return new AppConflict(
      'TIMER_RUNNING',
      `"${other?.title ?? 'Another activity'}" is already running. Pause or stop it first.`,
      { runningActivityId },
    );
  }

  private async findClosedSession(userId: string, sessionId: string): Promise<ActivityTimeSession> {
    const [row] = await this.db
      .select()
      .from(activityTimeSessions)
      .where(and(eq(activityTimeSessions.id, sessionId), eq(activityTimeSessions.userId, userId)))
      .limit(1);
    if (!row) throw notFound('Time entry');
    if (!row.endedAt) throw new BadRequestException('Stop or pause the timer before editing this entry.');
    return row;
  }
}
