import type { ActivityStatus } from '../db/schema.js';

export interface SummaryInput {
  status: ActivityStatus;
  plannedMinutes: number;
  actualSeconds: number;
}

export interface DaySummary {
  total: number;
  completed: number;
  pending: number;
  inProgress: number;
  skipped: number;
  cancelled: number;
  plannedMinutes: number;
  actualSeconds: number;
  /** completed / (total - cancelled) × 100, two decimals. */
  completionPercent: number;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Reporting rules (spec §12.7): pending/skipped never count as completed;
 * skipped and cancelled are reported separately; cancelled activities are
 * excluded from the completion denominator and from planned time.
 * Actual time always comes from tracked sessions.
 */
export function summarize(items: SummaryInput[]): DaySummary {
  const s: DaySummary = {
    total: items.length,
    completed: 0,
    pending: 0,
    inProgress: 0,
    skipped: 0,
    cancelled: 0,
    plannedMinutes: 0,
    actualSeconds: 0,
    completionPercent: 0,
  };
  for (const i of items) {
    if (i.status === 'COMPLETED') s.completed++;
    else if (i.status === 'PENDING') s.pending++;
    else if (i.status === 'IN_PROGRESS') s.inProgress++;
    else if (i.status === 'SKIPPED') s.skipped++;
    else s.cancelled++;
    if (i.status !== 'CANCELLED') s.plannedMinutes += i.plannedMinutes;
    s.actualSeconds += i.actualSeconds;
  }
  const denom = s.total - s.cancelled;
  s.completionPercent = denom > 0 ? round2((s.completed / denom) * 100) : 0;
  return s;
}
