export type ActivityStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "SKIPPED" | "CANCELLED";
export type RepeatType = "DAILY" | "WEEKDAYS" | "WEEKENDS" | "CUSTOM";
export type TimerState = "RUNNING" | "PAUSED" | "IDLE";

export interface CategoryRef {
  id: string;
  name: string;
  color: string;
}

export interface Category extends CategoryRef {
  isActive: boolean;
}

export interface RecurringActivity {
  id: string;
  title: string;
  description: string | null;
  notes: string | null;
  category: CategoryRef;
  /** Null when no time is set ("anytime"). */
  startTime: string | null;
  endTime: string | null;
  repeatType: RepeatType;
  repeatDays: number[];
  activeFrom: string;
  activeUntil: string | null;
  isActive: boolean;
}

export interface DailyActivity {
  id: string;
  recurringActivityId: string | null;
  title: string;
  description: string | null;
  notes: string | null;
  category: CategoryRef;
  activityDate: string;
  /** Null when no time is set ("anytime"). */
  startTime: string | null;
  endTime: string | null;
  plannedMinutes: number;
  status: ActivityStatus;
  isModified: boolean;
  completionTime: string | null;
  skipReason: string | null;
  actualSeconds: number;
  timer: { state: TimerState; runningSince: string | null };
}

/** An activity with a set start and end time. */
export type Timed<T extends { startTime: string | null; endTime: string | null }> = T & { startTime: string; endTime: string };

export function isTimed<T extends { startTime: string | null; endTime: string | null }>(a: T): a is Timed<T> {
  return a.startTime !== null && a.endTime !== null;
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
  completionPercent: number;
}

export interface DayView {
  date: string;
  today: string;
  timezone: string;
  serverNow: string;
  activities: DailyActivity[];
  /** Previous day's activities that run past midnight into this date. Not part of `summary`. */
  carryOver: DailyActivity[];
  summary: DaySummary;
}

export interface TimeSession {
  id: string;
  source: "TIMER" | "MANUAL";
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  note: string | null;
}

export interface ActiveTimer {
  serverNow: string;
  activity: DailyActivity | null;
}

export interface OverlapDetails {
  overlaps: Array<{ id: string; title: string; startTime: string; endTime: string; activityDate?: string }>;
}

export interface Journal {
  id: string;
  journalDate: string;
  wentWell: string | null;
  improvements: string | null;
  reminders: string | null;
  tomorrowPriorities: string | null;
  dailyRating: number | null;
  energyLevel: number | null;
  mood: string | null;
  overallSatisfaction: number | null;
  updatedAt: string;
}
