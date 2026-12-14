import { BadRequestException, Injectable } from '@nestjs/common';
import { and, count, desc, eq, gte, ilike, inArray, lt, lte, ne, notInArray, type SQL } from 'drizzle-orm';
import { CategoriesService } from '../categories/categories.service.js';
import { Clock } from '../common/clock.js';
import { addDays, daysBetween } from '../common/dates.js';
import { AppConflict } from '../common/errors.js';
import { isTimed, occursOn, slotError, slotsOverlap, type OptionalSlot, type TimeSlot } from '../common/schedule.js';
import { summarize, type DaySummary } from '../common/summary.js';
import type { Database, DbExecutor } from '../db/client.js';
import { InjectDb } from '../db/database.module.js';
import { activityTimeSessions, dailyActivities, recurringActivities } from '../db/schema.js';
import { GenerationService } from '../recurring-activities/generation.service.js';
import { UserTimeService } from '../users/user-time.service.js';
import { ActivityQueryService, type DailyActivityView } from './activity-query.service.js';
import type { CompleteDto, CreateDailyDto, SearchQueryDto, SkipDto, UpdateDailyDto } from './daily.dto.js';
import { SessionsRepository } from './sessions.repository.js';

export interface DayView {
  date: string;
  today: string;
  timezone: string;
  serverNow: string;
  activities: DailyActivityView[];
  /**
   * Activities from the previous day that run past midnight into this date
   * (e.g. sleep 22:00–06:00). Shown for context only: they belong to, and are
   * counted on, the previous day, so they are not part of `summary`.
   */
  carryOver: DailyActivityView[];
  summary: DaySummary;
}

const MAX_DAYS_AHEAD = 730;
const SNAPSHOT_FIELDS = ['title', 'categoryId', 'startTime', 'endTime', 'description'] as const;

@Injectable()
export class DailyService {
  constructor(
    @InjectDb() private readonly db: Database,
    private readonly query: ActivityQueryService,
    private readonly sessions: SessionsRepository,
    private readonly generation: GenerationService,
    private readonly categoriesService: CategoriesService,
    private readonly userTime: UserTimeService,
    private readonly clock: Clock,
  ) {}

  /** The schedule for one date. Generates missing recurring occurrences first. */
  async getDay(userId: string, date: string): Promise<DayView> {
    const { today, timezone, now } = await this.userTime.of(userId);
    if (daysBetween(today, date) > MAX_DAYS_AHEAD) {
      throw new BadRequestException('You can plan up to two years ahead.');
    }
    await this.generation.ensureThrough(userId, date, today);
    const [activities, carryOver] = await Promise.all([
      this.query.find(
        and(eq(dailyActivities.userId, userId), eq(dailyActivities.activityDate, date), eq(dailyActivities.isDeleted, false)),
      ),
      this.query.find(
        and(
          eq(dailyActivities.userId, userId),
          eq(dailyActivities.activityDate, addDays(date, -1)),
          eq(dailyActivities.isDeleted, false),
          ne(dailyActivities.status, 'CANCELLED'),
          lt(dailyActivities.endTime, dailyActivities.startTime),
        ),
      ),
    ]);
    return { date, today, timezone, serverNow: now.toISOString(), activities, carryOver, summary: summarize(activities) };
  }

  /**
   * Puts the regular schedule back on a date (today or later): adds any active
   * regular activity that should occur that day but is missing, and restores
   * ones removed from that day. Changed, completed or skipped days are left alone.
   */
  async loadRegular(userId: string, date: string): Promise<{ added: number; restored: number }> {
    const { today } = await this.userTime.of(userId);
    if (date < today) throw new BadRequestException('Regular activities can be loaded for today or a later date.');
    await this.generation.ensureThrough(userId, date, today);
    return this.db.transaction(async (tx) => {
      const templates = (
        await tx
          .select()
          .from(recurringActivities)
          .where(and(eq(recurringActivities.userId, userId), eq(recurringActivities.isActive, true)))
      ).filter((t) => occursOn(t, date));
      if (templates.length === 0) return { added: 0, restored: 0 };

      const restored = await tx
        .update(dailyActivities)
        .set({ isDeleted: false, deletedAt: null })
        .where(
          and(
            eq(dailyActivities.userId, userId),
            eq(dailyActivities.activityDate, date),
            eq(dailyActivities.isDeleted, true),
            inArray(dailyActivities.recurringActivityId, templates.map((t) => t.id)),
          ),
        )
        .returning({ id: dailyActivities.id });
      const added = await tx
        .insert(dailyActivities)
        .values(
          templates.map((t) => ({
            userId,
            recurringActivityId: t.id,
            categoryId: t.categoryId,
            title: t.title,
            description: t.description,
            activityDate: date,
            startTime: t.startTime,
            endTime: t.endTime,
          })),
        )
        .onConflictDoNothing({ target: [dailyActivities.recurringActivityId, dailyActivities.activityDate] })
        .returning({ id: dailyActivities.id });
      return { added: added.length, restored: restored.length };
    });
  }

  /** Adds a one-time activity to a single date. */
  async create(userId: string, dto: CreateDailyDto): Promise<DailyActivityView> {
    const slot = { startTime: dto.startTime ?? null, endTime: dto.endTime ?? null };
    this.assertTimes(slot);
    await this.categoriesService.assertUsable(userId, dto.categoryId);
    if (!dto.confirmOverlap && isTimed(slot)) await this.assertNoOverlap(userId, dto.activityDate, slot);
    const [row] = await this.db
      .insert(dailyActivities)
      .values({
        userId,
        title: dto.title,
        categoryId: dto.categoryId,
        activityDate: dto.activityDate,
        startTime: slot.startTime,
        endTime: slot.endTime,
        description: dto.description ?? null,
        notes: dto.notes ?? null,
      })
      .returning({ id: dailyActivities.id });
    return this.query.getOwned(userId, row.id);
  }

  /**
   * Edits or moves an activity on its own date only. The recurring template
   * and every other date stay unchanged. Tracking history is kept (same row).
   */
  async update(userId: string, id: string, dto: UpdateDailyDto): Promise<DailyActivityView> {
    const current = await this.query.getOwned(userId, id);
    const next = {
      title: dto.title ?? current.title,
      categoryId: dto.categoryId ?? current.category.id,
      startTime: dto.startTime !== undefined ? dto.startTime : current.startTime,
      endTime: dto.endTime !== undefined ? dto.endTime : current.endTime,
      description: dto.description !== undefined ? dto.description : current.description,
    };
    this.assertTimes(next);
    if (dto.categoryId && dto.categoryId !== current.category.id) {
      await this.categoriesService.assertUsable(userId, dto.categoryId);
    }
    const timesChanged = next.startTime !== current.startTime || next.endTime !== current.endTime;
    if (timesChanged && !dto.confirmOverlap && isTimed(next)) await this.assertNoOverlap(userId, current.activityDate, next, id);

    const currentSnapshot: Record<(typeof SNAPSHOT_FIELDS)[number], string | null> = {
      title: current.title,
      categoryId: current.category.id,
      startTime: current.startTime,
      endTime: current.endTime,
      description: current.description,
    };
    const snapshotChanged = SNAPSHOT_FIELDS.some((f) => next[f] !== currentSnapshot[f]);

    await this.db
      .update(dailyActivities)
      .set({
        ...next,
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(snapshotChanged ? { isModified: true } : {}),
      })
      .where(and(eq(dailyActivities.id, id), eq(dailyActivities.userId, userId)));
    return this.query.getOwned(userId, id);
  }

  /** Removes an activity from its date (soft delete). The recurring template is untouched. */
  async remove(userId: string, id: string): Promise<void> {
    await this.query.getOwned(userId, id);
    await this.db.transaction(async (tx) => {
      await this.sessions.closeRunning(tx, userId, id);
      await tx
        .update(dailyActivities)
        .set({ isDeleted: true, deletedAt: this.clock.now() })
        .where(and(eq(dailyActivities.id, id), eq(dailyActivities.userId, userId)));
    });
  }

  async complete(userId: string, id: string, dto: CompleteDto): Promise<DailyActivityView> {
    await this.query.getOwned(userId, id);
    return this.db.transaction(async (tx) => {
      await this.sessions.closeRunning(tx, userId, id);
      if (dto.actualMinutes !== undefined) await this.adjustTotal(tx, userId, id, dto.actualMinutes * 60);
      await tx
        .update(dailyActivities)
        .set({ status: 'COMPLETED', completionTime: this.clock.now(), skipReason: null })
        .where(eq(dailyActivities.id, id));
      return this.query.getOwned(userId, id, tx);
    });
  }

  async skip(userId: string, id: string, dto: SkipDto): Promise<DailyActivityView> {
    return this.setFinalStatus(userId, id, 'SKIPPED', dto.reason ?? null);
  }

  async cancel(userId: string, id: string): Promise<DailyActivityView> {
    return this.setFinalStatus(userId, id, 'CANCELLED', null);
  }

  /** Back to PENDING (e.g. marked complete by mistake). Tracked time is kept. */
  async reopen(userId: string, id: string): Promise<DailyActivityView> {
    await this.query.getOwned(userId, id);
    await this.db
      .update(dailyActivities)
      .set({ status: 'PENDING', completionTime: null, skipReason: null })
      .where(and(eq(dailyActivities.id, id), eq(dailyActivities.userId, userId)));
    return this.query.getOwned(userId, id);
  }

  async search(userId: string, q: SearchQueryDto): Promise<{ items: DailyActivityView[]; total: number; page: number; pageSize: number }> {
    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? 20;
    const conditions: SQL[] = [eq(dailyActivities.userId, userId), eq(dailyActivities.isDeleted, false)];
    if (q.q) conditions.push(ilike(dailyActivities.title, `%${q.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`));
    if (q.categoryId) conditions.push(eq(dailyActivities.categoryId, q.categoryId));
    if (q.status) conditions.push(eq(dailyActivities.status, q.status));
    if (q.from) conditions.push(gte(dailyActivities.activityDate, q.from));
    if (q.to) conditions.push(lte(dailyActivities.activityDate, q.to));
    // Default: do not list far-future generated days.
    if (!q.to) conditions.push(lte(dailyActivities.activityDate, (await this.userTime.of(userId)).today));
    const where = and(...conditions);

    const [{ total }] = await this.db.select({ total: count() }).from(dailyActivities).where(where);
    const ids = await this.db
      .select({ id: dailyActivities.id })
      .from(dailyActivities)
      .where(where)
      .orderBy(desc(dailyActivities.activityDate), desc(dailyActivities.startTime))
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    const items =
      ids.length === 0 ? [] : await this.query.find(inArray(dailyActivities.id, ids.map((r) => r.id)));
    items.sort((a, b) =>
      a.activityDate === b.activityDate
        ? (b.startTime ?? '').localeCompare(a.startTime ?? '')
        : b.activityDate.localeCompare(a.activityDate),
    );
    return { items, total, page, pageSize };
  }

  // ------------------------------------------------------------------ helpers

  private async setFinalStatus(userId: string, id: string, status: 'SKIPPED' | 'CANCELLED', reason: string | null) {
    await this.query.getOwned(userId, id);
    return this.db.transaction(async (tx) => {
      await this.sessions.closeRunning(tx, userId, id);
      await tx
        .update(dailyActivities)
        .set({ status, skipReason: reason, completionTime: null })
        .where(eq(dailyActivities.id, id));
      return this.query.getOwned(userId, id, tx);
    });
  }

  /** Records a manual adjustment so the total equals `targetSeconds` (history is preserved). */
  private async adjustTotal(exec: DbExecutor, userId: string, id: string, targetSeconds: number): Promise<void> {
    const view = await this.query.getOwned(userId, id, exec);
    const delta = targetSeconds - view.actualSeconds;
    if (delta === 0) return;
    const now = this.clock.now();
    await exec.insert(activityTimeSessions).values({
      userId,
      dailyActivityId: id,
      source: 'MANUAL',
      startedAt: now,
      endedAt: now,
      durationSeconds: delta,
      note: 'Adjusted when marking complete',
    });
  }

  private assertTimes(slot: OptionalSlot): void {
    const error = slotError(slot);
    if (error) throw new BadRequestException(error);
  }

  /** 409 OVERLAP unless confirmed. Considers same-day activities and midnight-crossing neighbours. */
  private async assertNoOverlap(userId: string, date: string, slot: TimeSlot, excludeId?: string): Promise<void> {
    const neighbours = await this.query.find(
      and(
        eq(dailyActivities.userId, userId),
        eq(dailyActivities.isDeleted, false),
        inArray(dailyActivities.activityDate, [addDays(date, -1), date, addDays(date, 1)]),
        notInArray(dailyActivities.status, ['SKIPPED', 'CANCELLED']),
        ...(excludeId ? [ne(dailyActivities.id, excludeId)] : []),
      ),
    );
    const conflicts = neighbours.filter(isTimed).filter((n) => slotsOverlap(slot, n, daysBetween(date, n.activityDate)));
    if (conflicts.length > 0) {
      throw new AppConflict('OVERLAP', `This overlaps with ${conflicts.map((c) => `"${c.title}"`).join(', ')}.`, {
        overlaps: conflicts.map((c) => ({ id: c.id, title: c.title, startTime: c.startTime, endTime: c.endTime, activityDate: c.activityDate })),
      });
    }
  }
}
