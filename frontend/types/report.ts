import type { CategoryRef, DailyActivity, DaySummary } from "./activity";

export interface CategoryTotal {
  categoryId: string;
  name: string;
  color: string;
  activities: number;
  plannedMinutes: number;
  actualSeconds: number;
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

export interface DailyReport {
  date: string;
  summary: DaySummary;
  byCategory: CategoryTotal[];
  activities: DailyActivity[];
  notCompleted: DailyActivity[];
  completedOutsideSchedule: DailyActivity[];
}

export interface RangeReport {
  startDate: string;
  endDate: string;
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

export interface ActivityReport {
  activity: { id: string; title: string; isActive: boolean; category: CategoryRef };
  scheduled: number;
  completed: number;
  skipped: number;
  cancelled: number;
  totalActualSeconds: number;
  averageActualSeconds: number;
  completionPercent: number;
  history: DailyActivity[];
}
