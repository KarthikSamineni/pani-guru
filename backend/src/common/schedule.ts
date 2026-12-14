/**
 * Pure scheduling rules shared by recurring and daily activities.
 */
import type { RepeatType } from '../db/schema.js';
import { isoWeekday, timeToMinutes } from './dates.js';

export interface RepeatRule {
  repeatType: RepeatType;
  repeatDays: number[];
  activeFrom: string;
  activeUntil: string | null;
}

/** ISO weekdays (1 = Mon … 7 = Sun) a rule repeats on. */
export function weekdaysOf(rule: Pick<RepeatRule, 'repeatType' | 'repeatDays'>): number[] {
  switch (rule.repeatType) {
    case 'DAILY':
      return [1, 2, 3, 4, 5, 6, 7];
    case 'WEEKDAYS':
      return [1, 2, 3, 4, 5];
    case 'WEEKENDS':
      return [6, 7];
    case 'CUSTOM':
      return [...new Set(rule.repeatDays)].sort((a, b) => a - b);
  }
}

/** Whether a recurring rule produces an occurrence on the given date. */
export function occursOn(rule: RepeatRule, date: string): boolean {
  if (date < rule.activeFrom) return false;
  if (rule.activeUntil && date > rule.activeUntil) return false;
  return weekdaysOf(rule).includes(isoWeekday(date));
}

export interface TimeSlot {
  startTime: string;
  endTime: string;
}

/** A slot whose times may be unset (an "anytime" activity). */
export interface OptionalSlot {
  startTime: string | null;
  endTime: string | null;
}

export function isTimed<T extends OptionalSlot>(slot: T): slot is T & TimeSlot {
  return slot.startTime !== null && slot.endTime !== null;
}

/** Start and end are both set (and different) or both empty. Returns an error message or null. */
export function slotError(slot: OptionalSlot): string | null {
  if ((slot.startTime === null) !== (slot.endTime === null)) return 'Set both start and end time, or leave both empty.';
  if (slot.startTime !== null && slot.startTime === slot.endTime) return 'Start and end time cannot be the same.';
  return null;
}

/** [start, end) in minutes from midnight; end may exceed 1440 for midnight-crossing slots. */
export function slotMinutes(slot: TimeSlot): [number, number] {
  const s = timeToMinutes(slot.startTime);
  let e = timeToMinutes(slot.endTime);
  if (e <= s) e += 1440;
  return [s, e];
}

/**
 * Whether two slots overlap. `dayOffset` is how many days b starts after a
 * (e.g. -1 when b is yesterday's midnight-crossing activity).
 */
export function slotsOverlap(a: TimeSlot, b: TimeSlot, dayOffset = 0): boolean {
  const [as, ae] = slotMinutes(a);
  const [bs0, be0] = slotMinutes(b);
  const bs = bs0 + dayOffset * 1440;
  const be = be0 + dayOffset * 1440;
  return as < be && bs < ae;
}
