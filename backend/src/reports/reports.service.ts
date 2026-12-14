import { BadRequestException, Injectable } from '@nestjs/common';
import { and, eq, gte, lte } from 'drizzle-orm';
import { daysBetween, monthBounds } from '../common/dates.js';
import { notFound } from '../common/errors.js';
import { round2, summarize, type DaySummary } from '../common/summary.js';
import type { Database } from '../db/client.js';
import { InjectDb } from '../db/database.module.js';
import { dailyActivities, recurringActivities } from '../db/schema.js';
import { ActivityQueryService, type DailyActivityView } from '../daily-activities/activity-query.service.js';
import { UserTimeService } from '../users/user-time.service.js';
import { byCategory, completedOutsideSchedule, localCompletion, rangeStats, toCsv, type CategoryTotal, type RangeStats } from './report-math.js';
import type { ExportQuery } from './reports.dto.js';

export interface DailyReport {
  date: string;
  summary: DaySummary;
  byCategory: CategoryTotal[];
  activities: DailyActivityView[];
  notCompleted: DailyActivityView[];
  completedOutsideSchedule: DailyActivityView[];
}

export interface ActivityReport {
  activity: { id: string; title: string; isActive: boolean; category: { id: string; name: string; color: string } };
  scheduled: number;
  completed: number;
  skipped: number;
  cancelled: number;
  totalActualSeconds: number;
  averageActualSeconds: number;
  completionPercent: number;
  history: DailyActivityView[];
}

const MAX_RANGE_DAYS = 366;

/** All report numbers come from stored activities and time sessions, in the user's timezone. */
@Injectable()
export class ReportsService {
  constructor(
    @InjectDb() private readonly db: Database,
    private readonly query: ActivityQueryService,
    private readonly userTime: UserTimeService,
  ) {}

  async daily(userId: string, date: string): Promise<DailyReport> {
    const { timezone } = await this.userTime.of(userId);
    const activities = await this.load(userId, date, date);
    return {
      date,
      summary: summarize(activities),
      byCategory: byCategory(activities),
      activities,
      notCompleted: activities.filter((a) => a.status === 'PENDING' || a.status === 'IN_PROGRESS'),
      completedOutsideSchedule: completedOutsideSchedule(activities, timezone),
    };
  }

  async range(userId: string, startDate: string, endDate: string): Promise<RangeStats> {
    this.assertRange(startDate, endDate);
    const { today } = await this.userTime.of(userId);
    return rangeStats(await this.load(userId, startDate, endDate), startDate, endDate, today);
  }

  monthly(userId: string, month: number, year: number): Promise<RangeStats> {
    const { start, end } = monthBounds(year, month);
    return this.range(userId, start, end);
  }

  async category(userId: string, startDate: string, endDate: string): Promise<{ startDate: string; endDate: string; categories: CategoryTotal[] }> {
    this.assertRange(startDate, endDate);
    const { today } = await this.userTime.of(userId);
    const until = endDate < today ? endDate : today;
    const items = startDate <= until ? await this.load(userId, startDate, until) : [];
    return { startDate, endDate, categories: byCategory(items) };
  }

  /** History of one recurring activity, up to today. */
  async activity(userId: string, recurringId: string): Promise<ActivityReport> {
    const [tpl] = await this.db
      .select()
      .from(recurringActivities)
      .where(and(eq(recurringActivities.id, recurringId), eq(recurringActivities.userId, userId)))
      .limit(1);
    if (!tpl) throw notFound('Activity');
    const { today } = await this.userTime.of(userId);
    const history = await this.query.find(
      and(
        eq(dailyActivities.userId, userId),
        eq(dailyActivities.recurringActivityId, recurringId),
        eq(dailyActivities.isDeleted, false),
        lte(dailyActivities.activityDate, today),
      ),
    );
    history.sort((a, b) => b.activityDate.localeCompare(a.activityDate));
    const s = summarize(history);
    const tracked = history.filter((h) => h.actualSeconds > 0);
    const categoryView = history[0]?.category;
    return {
      activity: {
        id: tpl.id,
        title: tpl.title,
        isActive: tpl.isActive,
        category: categoryView ?? { id: tpl.categoryId, name: '', color: '#64748B' },
      },
      scheduled: s.total,
      completed: s.completed,
      skipped: s.skipped,
      cancelled: s.cancelled,
      totalActualSeconds: s.actualSeconds,
      averageActualSeconds: tracked.length > 0 ? Math.round(s.actualSeconds / tracked.length) : 0,
      completionPercent: s.completionPercent,
      history: history.slice(0, 200),
    };
  }

  /** CSV of every activity in the period (one row per activity). */
  async exportCsv(userId: string, q: ExportQuery): Promise<{ filename: string; csv: string }> {
    const { start, end } = this.periodOf(q);
    this.assertRange(start, end);
    const { timezone } = await this.userTime.of(userId);
    const items = await this.load(userId, start, end);
    const rows: Array<Array<string | number | null>> = [
      ['Date', 'Activity', 'Category', 'Status', 'Start', 'End', 'Planned (min)', 'Actual (min)', 'Completed at', 'Skip reason', 'Notes'],
      ...items.map((a) => [
        a.activityDate,
        a.title,
        a.category.name,
        a.status,
        a.startTime ?? '',
        a.endTime ?? '',
        a.status === 'CANCELLED' ? 0 : a.plannedMinutes,
        round2(a.actualSeconds / 60),
        localCompletion(a, timezone),
        a.skipReason,
        a.notes,
      ]),
    ];
    const s = summarize(items);
    rows.push([]);
    rows.push(['Total activities', s.total]);
    rows.push(['Completed', s.completed]);
    rows.push(['Pending', s.pending + s.inProgress]);
    rows.push(['Skipped', s.skipped]);
    rows.push(['Cancelled', s.cancelled]);
    rows.push(['Completion %', s.completionPercent]);
    rows.push(['Planned (min)', s.plannedMinutes]);
    rows.push(['Actual (min)', round2(s.actualSeconds / 60)]);
    const filename = start === end ? `pani-guru-${q.period}-${start}.csv` : `pani-guru-${q.period}-${start}_to_${end}.csv`;
    return { filename, csv: toCsv(rows) };
  }

  private periodOf(q: ExportQuery): { start: string; end: string } {
    if (q.period === 'daily') {
      if (!q.date) throw new BadRequestException('date is required for a daily export');
      return { start: q.date, end: q.date };
    }
    if (q.period === 'monthly') {
      if (!q.month || !q.year) throw new BadRequestException('month and year are required for a monthly export');
      return monthBounds(q.year, q.month);
    }
    if (!q.startDate || !q.endDate) throw new BadRequestException('startDate and endDate are required');
    return { start: q.startDate, end: q.endDate };
  }

  private assertRange(start: string, end: string): void {
    if (end < start) throw new BadRequestException('End date must be on or after start date.');
    if (daysBetween(start, end) >= MAX_RANGE_DAYS) throw new BadRequestException('Choose a range of one year or less.');
  }

  private load(userId: string, start: string, end: string): Promise<DailyActivityView[]> {
    return this.query.find(
      and(
        eq(dailyActivities.userId, userId),
        eq(dailyActivities.isDeleted, false),
        gte(dailyActivities.activityDate, start),
        lte(dailyActivities.activityDate, end),
      ),
    );
  }
}
