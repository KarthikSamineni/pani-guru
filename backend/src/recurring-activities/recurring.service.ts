import { BadRequestException, Injectable } from '@nestjs/common';
import { and, asc, eq, gte, inArray, ne, notExists, sql, type SQL } from 'drizzle-orm';
import { CategoriesService } from '../categories/categories.service.js';
import { addDays, maxDate, normalizeTime, normalizeTimeOrNull } from '../common/dates.js';
import { AppConflict, notFound } from '../common/errors.js';
import { isTimed, occursOn, slotError, slotsOverlap, weekdaysOf, type OptionalSlot, type RepeatRule, type TimeSlot } from '../common/schedule.js';
import type { Database, DbExecutor } from '../db/client.js';
import { InjectDb } from '../db/database.module.js';
import {
  activityTimeSessions,
  categories,
  dailyActivities,
  recurringActivities,
  type RecurringActivity,
} from '../db/schema.js';
import { UserTimeService } from '../users/user-time.service.js';
import { GenerationService } from './generation.service.js';
import type { CreateRecurringDto, UpdateRecurringDto } from './recurring.dto.js';

export interface RecurringView {
  id: string;
  title: string;
  description: string | null;
  notes: string | null;
  category: { id: string; name: string; color: string };
  startTime: string | null;
  endTime: string | null;
  repeatType: RecurringActivity['repeatType'];
  repeatDays: number[];
  activeFrom: string;
  activeUntil: string | null;
  isActive: boolean;
}

type Template = RepeatRule & TimeSlot & { id: string; title: string };

@Injectable()
export class RecurringService {
  constructor(
    @InjectDb() private readonly db: Database,
    private readonly categoriesService: CategoriesService,
    private readonly generation: GenerationService,
    private readonly userTime: UserTimeService,
  ) {}

  async list(userId: string, includeInactive: boolean): Promise<RecurringView[]> {
    return this.query(
      includeInactive
        ? eq(recurringActivities.userId, userId)
        : and(eq(recurringActivities.userId, userId), eq(recurringActivities.isActive, true)),
    );
  }

  async get(userId: string, id: string): Promise<RecurringView> {
    const [row] = await this.query(and(eq(recurringActivities.userId, userId), eq(recurringActivities.id, id)));
    if (!row) throw notFound('Activity');
    return row;
  }

  async create(userId: string, dto: CreateRecurringDto): Promise<RecurringView> {
    const { today } = await this.userTime.of(userId);
    const rule: RepeatRule = {
      repeatType: dto.repeatType,
      repeatDays: dto.repeatType === 'CUSTOM' ? (dto.repeatDays ?? []) : [],
      activeFrom: dto.activeFrom ?? today,
      activeUntil: dto.activeUntil ?? null,
    };
    const slot: OptionalSlot = { startTime: dto.startTime ?? null, endTime: dto.endTime ?? null };
    this.validate(rule, slot);
    await this.categoriesService.assertUsable(userId, dto.categoryId);
    if (!dto.confirmOverlap && isTimed(slot)) {
      await this.assertNoOverlap(userId, { ...rule, ...slot, id: '', title: dto.title });
    }

    const created = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(recurringActivities)
        .values({
          userId,
          categoryId: dto.categoryId,
          title: dto.title,
          description: dto.description ?? null,
          notes: dto.notes ?? null,
          ...slot,
          ...rule,
        })
        .returning();
      await this.generation.fill(tx, row, today, addDays(today, this.generation.windowDays));
      return row;
    });
    return this.get(userId, created.id);
  }

  /**
   * Updates a template. Days already generated are handled per `applyTo`:
   * - UPCOMING_UNTOUCHED (default): today/future rows the user has not touched
   *   (pending, not edited, not deleted, no tracked time) take the new values;
   *   rows that no longer match the repeat rule are removed.
   * - FUTURE_ONLY: existing rows are left as they are.
   * Completed, edited, skipped or past rows are never changed in either mode.
   */
  async update(userId: string, id: string, dto: UpdateRecurringDto): Promise<RecurringView> {
    const current = await this.findOwned(userId, id);
    const { today } = await this.userTime.of(userId);
    const repeatType = dto.repeatType ?? current.repeatType;
    const merged = {
      title: dto.title ?? current.title,
      description: dto.description !== undefined ? dto.description : current.description,
      notes: dto.notes !== undefined ? dto.notes : current.notes,
      categoryId: dto.categoryId ?? current.categoryId,
      startTime: dto.startTime !== undefined ? dto.startTime : normalizeTimeOrNull(current.startTime),
      endTime: dto.endTime !== undefined ? dto.endTime : normalizeTimeOrNull(current.endTime),
      repeatType,
      repeatDays: repeatType === 'CUSTOM' ? (dto.repeatDays ?? current.repeatDays) : [],
      activeFrom: dto.activeFrom ?? current.activeFrom,
      activeUntil: dto.activeUntil !== undefined ? dto.activeUntil : current.activeUntil,
      isActive: dto.isActive ?? current.isActive,
    };
    this.validate(merged, merged);
    if (dto.categoryId && dto.categoryId !== current.categoryId) {
      await this.categoriesService.assertUsable(userId, dto.categoryId);
    }
    if (merged.isActive && !dto.confirmOverlap && isTimed(merged)) {
      await this.assertNoOverlap(userId, { ...merged, id, title: merged.title });
    }

    await this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(recurringActivities)
        .set(merged)
        .where(eq(recurringActivities.id, id))
        .returning();

      if (!merged.isActive) {
        await this.removeUntouched(tx, userId, id, today);
        return;
      }
      if ((dto.applyTo ?? 'UPCOMING_UNTOUCHED') === 'UPCOMING_UNTOUCHED') {
        await this.applyToUntouched(tx, userId, updated, today);
      }
      // Add occurrences that now match the rule (existing rows are never touched by fill).
      const through = maxDate(current.generatedUntil ?? today, addDays(today, this.generation.windowDays));
      await this.generation.fill(tx, updated, today, through);
    });
    return this.get(userId, id);
  }

  /** Deactivates a template: no more generation; untouched upcoming days are removed; history stays. */
  async deactivate(userId: string, id: string): Promise<void> {
    await this.findOwned(userId, id);
    const { today } = await this.userTime.of(userId);
    await this.db.transaction(async (tx) => {
      await tx.update(recurringActivities).set({ isActive: false }).where(eq(recurringActivities.id, id));
      await this.removeUntouched(tx, userId, id, today);
    });
  }

  /**
   * Permanently deletes an inactive template. Days already on the schedule
   * (completed, skipped, edited — history) are kept as one-off activities
   * (their link is set to null by the foreign key).
   */
  async remove(userId: string, id: string): Promise<void> {
    const current = await this.findOwned(userId, id);
    if (current.isActive) {
      throw new AppConflict('STILL_ACTIVE', 'Deactivate this activity before deleting it.');
    }
    await this.db
      .delete(recurringActivities)
      .where(and(eq(recurringActivities.id, id), eq(recurringActivities.userId, userId)));
  }

  // ------------------------------------------------------------------ helpers

  private untouched(userId: string, id: string, today: string): SQL | undefined {
    return and(
      eq(dailyActivities.userId, userId),
      eq(dailyActivities.recurringActivityId, id),
      eq(dailyActivities.isModified, false),
      eq(dailyActivities.isDeleted, false),
      eq(dailyActivities.status, 'PENDING'),
      gte(dailyActivities.activityDate, today),
      notExists(
        this.db
          .select({ one: sql`1` })
          .from(activityTimeSessions)
          .where(eq(activityTimeSessions.dailyActivityId, dailyActivities.id)),
      ),
    );
  }

  private async removeUntouched(exec: DbExecutor, userId: string, id: string, today: string): Promise<void> {
    // Hard delete is safe: these rows carry no user data (untouched, no time tracked).
    await exec.delete(dailyActivities).where(this.untouched(userId, id, today));
  }

  private async applyToUntouched(exec: DbExecutor, userId: string, t: RecurringActivity, today: string): Promise<void> {
    const rows = await exec
      .select({ id: dailyActivities.id, activityDate: dailyActivities.activityDate })
      .from(dailyActivities)
      .where(this.untouched(userId, t.id, today));
    const noLongerMatching = rows.filter((r) => !occursOn(t, r.activityDate)).map((r) => r.id);
    if (noLongerMatching.length > 0) {
      await exec.delete(dailyActivities).where(inArray(dailyActivities.id, noLongerMatching));
    }
    await exec
      .update(dailyActivities)
      .set({
        title: t.title,
        description: t.description,
        categoryId: t.categoryId,
        startTime: t.startTime,
        endTime: t.endTime,
      })
      .where(this.untouched(userId, t.id, today));
  }

  private validate(rule: RepeatRule, slot: OptionalSlot): void {
    const error = slotError(slot);
    if (error) throw new BadRequestException(error);
    if (rule.repeatType === 'CUSTOM' && rule.repeatDays.length === 0) {
      throw new BadRequestException('Pick at least one day for a custom repeat.');
    }
    if (rule.activeUntil && rule.activeUntil < rule.activeFrom) {
      throw new BadRequestException('"Active until" must be on or after "Active from".');
    }
  }

  /** Warns (409 OVERLAP) when another active template shares a day and time. */
  private async assertNoOverlap(userId: string, candidate: Template): Promise<void> {
    const others = await this.db
      .select()
      .from(recurringActivities)
      .where(
        and(
          eq(recurringActivities.userId, userId),
          eq(recurringActivities.isActive, true),
          ...(candidate.id ? [ne(recurringActivities.id, candidate.id)] : []),
        ),
      );
    const days = new Set(weekdaysOf(candidate));
    const conflicts = others.filter(isTimed).filter((o) => {
      const sharesDay = weekdaysOf(o).some((d) => days.has(d));
      const rangesMeet =
        (!o.activeUntil || candidate.activeFrom <= o.activeUntil) &&
        (!candidate.activeUntil || o.activeFrom <= candidate.activeUntil);
      return sharesDay && rangesMeet && slotsOverlap(candidate, { startTime: o.startTime, endTime: o.endTime });
    });
    if (conflicts.length > 0) {
      throw new AppConflict('OVERLAP', `This overlaps with ${conflicts.map((c) => `"${c.title}"`).join(', ')}.`, {
        overlaps: conflicts.map((c) => ({
          id: c.id,
          title: c.title,
          startTime: normalizeTime(c.startTime),
          endTime: normalizeTime(c.endTime),
        })),
      });
    }
  }

  private async findOwned(userId: string, id: string): Promise<RecurringActivity> {
    const [row] = await this.db
      .select()
      .from(recurringActivities)
      .where(and(eq(recurringActivities.id, id), eq(recurringActivities.userId, userId)))
      .limit(1);
    if (!row) throw notFound('Activity');
    return row;
  }

  private async query(where: SQL | undefined): Promise<RecurringView[]> {
    const rows = await this.db
      .select({ r: recurringActivities, c: { id: categories.id, name: categories.name, color: categories.color } })
      .from(recurringActivities)
      .innerJoin(categories, eq(categories.id, recurringActivities.categoryId))
      .where(where)
      .orderBy(asc(recurringActivities.startTime), asc(recurringActivities.title));
    return rows.map(({ r, c }) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      notes: r.notes,
      category: c,
      startTime: normalizeTimeOrNull(r.startTime),
      endTime: normalizeTimeOrNull(r.endTime),
      repeatType: r.repeatType,
      repeatDays: r.repeatDays,
      activeFrom: r.activeFrom,
      activeUntil: r.activeUntil,
      isActive: r.isActive,
    }));
  }
}
