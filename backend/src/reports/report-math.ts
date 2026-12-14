/**
 * Pure report calculations (no I/O) so they can be unit-tested.
 */
import { zonedParts, zonedToUtc, addDays, dateRange } from '../common/dates.js';
import { round2, summarize, type DaySummary } from '../common/summary.js';
import type { DailyActivityView } from '../daily-activities/activity-query.service.js';

export interface CategoryTotal {
  categoryId: string;
  name: string;
  color: string;
  activities: number;
  plannedMinutes: number;
  actualSeconds: number;
  /** Share of all actual time in the period, 0–100. */
  percent: number;
}

export interface DayPoint {
  date: string;
  total: number;
  completed: number;
  completionPercent: number;
  actualSeconds: number;
  plannedMinutes: number;
}

export function byCategory(items: DailyActivityView[]): CategoryTotal[] {
  const map = new Map<string, CategoryTotal>();
  for (const a of items) {
    const t = map.get(a.category.id) ?? {
      categoryId: a.category.id,
      name: a.category.name,
      color: a.category.color,
      activities: 0,
      plannedMinutes: 0,
      actualSeconds: 0,
      percent: 0,
    };
    t.activities++;
    if (a.status !== 'CANCELLED') t.plannedMinutes += a.plannedMinutes;
    t.actualSeconds += a.actualSeconds;
    map.set(a.category.id, t);
  }
  const all = [...map.values()];
  const totalActual = all.reduce((s, t) => s + t.actualSeconds, 0);
  for (const t of all) t.percent = totalActual > 0 ? round2((t.actualSeconds / totalActual) * 100) : 0;
  return all.sort((a, b) => b.actualSeconds - a.actualSeconds || b.plannedMinutes - a.plannedMinutes);
}

/** Completed activities whose completion time falls outside their scheduled slot (user's timezone). */
export function completedOutsideSchedule(items: DailyActivityView[], tz: string): DailyActivityView[] {
  return items.filter((a) => {
    if (a.status !== 'COMPLETED' || !a.completionTime || a.startTime === null || a.endTime === null) return false;
    const done = new Date(a.completionTime).getTime();
    const start = zonedToUtc(a.activityDate, a.startTime, tz).getTime();
    const endDate = a.endTime <= a.startTime ? addDays(a.activityDate, 1) : a.activityDate;
    const end = zonedToUtc(endDate, a.endTime, tz).getTime();
    return done < start || done > end;
  });
}

export function localCompletion(a: DailyActivityView, tz: string): string | null {
  if (!a.completionTime) return null;
  const p = zonedParts(new Date(a.completionTime), tz);
  const hh = String(Math.floor(p.minutes / 60)).padStart(2, '0');
  const mm = String(p.minutes % 60).padStart(2, '0');
  return `${p.date} ${hh}:${mm}`;
}

export interface RangeStats {
  startDate: string;
  endDate: string;
  /** Last date included in the statistics (future days are excluded). */
  statsThrough: string | null;
  summary: DaySummary;
  days: DayPoint[];
  averageDailyCompletion: number;
  averageActualSecondsPerDay: number;
  bestDay: DayPoint | null;
  worstDay: DayPoint | null;
  byCategory: CategoryTotal[];
  mostSkipped: Array<{ title: string; count: number }>;
  mostTimeConsuming: Array<{ title: string; actualSeconds: number }>;
}

/** Statistics for [start, end], counting only days up to `today`. */
export function rangeStats(items: DailyActivityView[], start: string, end: string, today: string): RangeStats {
  const through = end < today ? end : today;
  const included = start <= through ? items.filter((a) => a.activityDate >= start && a.activityDate <= through) : [];
  const dates = start <= through ? dateRange(start, through) : [];

  const days: DayPoint[] = dates.map((date) => {
    const s = summarize(included.filter((a) => a.activityDate === date));
    return {
      date,
      total: s.total,
      completed: s.completed,
      completionPercent: s.completionPercent,
      actualSeconds: s.actualSeconds,
      plannedMinutes: s.plannedMinutes,
    };
  });
  const active = days.filter((d) => d.total > 0);
  const rank = (a: DayPoint, b: DayPoint) => a.completionPercent - b.completionPercent || a.actualSeconds - b.actualSeconds;
  const sorted = [...active].sort(rank);

  const skipped = new Map<string, number>();
  const time = new Map<string, number>();
  for (const a of included) {
    if (a.status === 'SKIPPED') skipped.set(a.title, (skipped.get(a.title) ?? 0) + 1);
    time.set(a.title, (time.get(a.title) ?? 0) + a.actualSeconds);
  }
  const summary = summarize(included);

  return {
    startDate: start,
    endDate: end,
    statsThrough: dates.length > 0 ? through : null,
    summary,
    days,
    averageDailyCompletion: active.length > 0 ? round2(active.reduce((s, d) => s + d.completionPercent, 0) / active.length) : 0,
    averageActualSecondsPerDay: dates.length > 0 ? Math.round(summary.actualSeconds / dates.length) : 0,
    bestDay: sorted.at(-1) ?? null,
    worstDay: sorted[0] ?? null,
    byCategory: byCategory(included),
    mostSkipped: [...skipped.entries()]
      .map(([title, count]) => ({ title, count }))
      .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title))
      .slice(0, 5),
    mostTimeConsuming: [...time.entries()]
      .filter(([, s]) => s > 0)
      .map(([title, actualSeconds]) => ({ title, actualSeconds }))
      .sort((a, b) => b.actualSeconds - a.actualSeconds)
      .slice(0, 5),
  };
}

/** RFC 4180 CSV with protection against spreadsheet formula injection. */
export function toCsv(rows: Array<Array<string | number | null>>): string {
  const cell = (v: string | number | null): string => {
    if (v === null) return '';
    let s = String(v);
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
