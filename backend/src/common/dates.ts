/**
 * Calendar helpers. Dates are 'YYYY-MM-DD' strings and times are 'HH:MM'
 * wall-clock strings in the user's timezone. Arithmetic on dates is done in
 * UTC so it is never affected by the server's own timezone.
 */

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

export function isValidDate(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === value;
}

export function isValidTime(value: string): boolean {
  return TIME_RE.test(value);
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function toUtcMs(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtcMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return fromUtcMs(toUtcMs(date) + days * 86_400_000);
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUtcMs(b) - toUtcMs(a)) / 86_400_000);
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: string): number {
  const day = new Date(toUtcMs(date)).getUTCDay();
  return day === 0 ? 7 : day;
}

export function maxDate(a: string, b: string): string {
  return a > b ? a : b;
}

export function minDate(a: string, b: string): string {
  return a < b ? a : b;
}

/** Inclusive list of dates from start to end. */
export function dateRange(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

/** 'HH:MM:SS' or 'HH:MM' -> 'HH:MM'. */
export function normalizeTime(value: string): string {
  return value.slice(0, 5);
}

export function normalizeTimeOrNull(value: string | null): string | null {
  return value === null ? null : normalizeTime(value);
}

export function timeToMinutes(value: string): number {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
}

/** Scheduled length in minutes. end < start means the activity ends the next day. */
/** Scheduled length in minutes; 0 for an activity without a set time. */
export function plannedMinutes(start: string | null, end: string | null): number {
  if (start === null || end === null) return 0;
  const s = timeToMinutes(start);
  const e = timeToMinutes(end);
  return e > s ? e - s : e + 1440 - s;
}

interface ZonedParts {
  date: string;
  minutes: number;
  seconds: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatterFor(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(tz, f);
  }
  return f;
}

/** Local calendar date and time-of-day of an instant in a timezone. */
export function zonedParts(instant: Date, tz: string): ZonedParts {
  const parts = Object.fromEntries(
    formatterFor(tz)
      .formatToParts(instant)
      .map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
    seconds: Number(parts.second),
  };
}

/** Today's date in the given timezone. */
export function todayIn(tz: string, now: Date): string {
  return zonedParts(now, tz).date;
}

function offsetMs(instantMs: number, tz: string): number {
  const p = zonedParts(new Date(instantMs), tz);
  const asUtc = toUtcMs(p.date) + p.minutes * 60_000 + p.seconds * 1000;
  return asUtc - Math.floor(instantMs / 1000) * 1000;
}

/** The UTC instant of a local date + wall-clock time in a timezone. */
export function zonedToUtc(date: string, time: string, tz: string): Date {
  const guess = toUtcMs(date) + timeToMinutes(time) * 60_000;
  let result = guess - offsetMs(guess, tz);
  // Re-check once in case the guess fell on the other side of a DST change.
  result = guess - offsetMs(result, tz);
  return new Date(result);
}

/** Monday..Sunday week containing date. */
export function weekBounds(date: string): { start: string; end: string } {
  const start = addDays(date, 1 - isoWeekday(date));
  return { start, end: addDays(start, 6) };
}

export function monthBounds(year: number, month: number): { start: string; end: string } {
  const start = fromUtcMs(Date.UTC(year, month - 1, 1));
  const end = fromUtcMs(Date.UTC(year, month, 0));
  return { start, end };
}
