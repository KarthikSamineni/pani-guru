import type { TimeFormat } from "@/types/user";
import type { RepeatType } from "@/types/activity";

/** 'HH:MM' -> '6:00 AM' or '06:00'. */
export function formatTime(hhmm: string, format: TimeFormat): string {
  const [h, m] = hhmm.split(":").map(Number);
  if (format === "24h") return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  const suffix = h < 12 ? "AM" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Time range, or "Anytime" for an activity without a set time. */
export function formatRange(start: string | null, end: string | null, format: TimeFormat): string {
  if (!start || !end) return "Anytime";
  return `${formatTime(start, format)} – ${formatTime(end, format)}`;
}

/** 5400 -> '1h 30m'; 59 -> '0m'; with seconds for live timers: '12:05'. */
export function formatDuration(seconds: number): string {
  const sign = seconds < 0 ? "-" : "";
  const total = Math.round(Math.abs(seconds) / 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${sign}${m}m`;
  return m === 0 ? `${sign}${h}h` : `${sign}${h}h ${m}m`;
}

export function formatMinutes(minutes: number): string {
  return formatDuration(minutes * 60);
}

/** Live stopwatch display: 'H:MM:SS' or 'MM:SS'. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Today's date (YYYY-MM-DD) in a timezone. */
export function todayIn(tz: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Minutes since midnight in a timezone. */
export function minutesNowIn(tz: string, now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return get("hour") * 60 + get("minute");
}

function utc(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(date: string, days: number): string {
  const d = utc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isoWeekday(date: string): number {
  const day = utc(date).getUTCDay();
  return day === 0 ? 7 : day;
}

export function weekBounds(date: string): { start: string; end: string } {
  const start = addDays(date, 1 - isoWeekday(date));
  return { start, end: addDays(start, 6) };
}

export function monthBounds(date: string): { start: string; end: string; month: number; year: number } {
  const [y, m] = date.split("-").map(Number);
  const start = `${y}-${String(m).padStart(2, "0")}-01`;
  const end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return { start, end, month: m, year: y };
}

/** 'Thursday, 10 December 2026'. */
export function formatDateLong(date: string): string {
  return utc(date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** 'Thu, 10 Dec'. */
export function formatDateShort(date: string): string {
  return utc(date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

export function relativeDayLabel(date: string, today: string): string | null {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  if (date === addDays(today, 1)) return "Tomorrow";
  return null;
}

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const WEEKDAY_OPTIONS = DAY_NAMES.map((label, i) => ({ value: i + 1, label }));

export function repeatLabel(type: RepeatType, days: number[]): string {
  switch (type) {
    case "DAILY":
      return "Every day";
    case "WEEKDAYS":
      return "Mon – Fri";
    case "WEEKENDS":
      return "Weekends";
    case "CUSTOM":
      return days.length ? [...days].sort((a, b) => a - b).map((d) => DAY_NAMES[d - 1]).join(", ") : "Custom";
  }
}

/** A timestamp's clock time in the user's zone and time format, e.g. "6:05 PM" / "18:05". */
export function formatInstant(iso: string, tz: string, format: TimeFormat): string {
  const min = minutesNowIn(tz, new Date(iso));
  return formatTime(minutesToTime(min), format);
}

/** A timestamp as "Sun, 6 Dec · 6:05 PM" in the user's zone and time format. */
export function formatDateTime(iso: string, tz: string, format: TimeFormat): string {
  return `${formatDateShort(todayIn(tz, new Date(iso)))} · ${formatInstant(iso, tz, format)}`;
}
