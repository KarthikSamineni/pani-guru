import { occursOn, slotsOverlap, weekdaysOf } from './schedule.js';

describe('schedule rules', () => {
  const base = { repeatDays: [], activeFrom: '2026-12-01', activeUntil: null };

  it('maps repeat types to weekdays', () => {
    expect(weekdaysOf({ repeatType: 'DAILY', repeatDays: [] })).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(weekdaysOf({ repeatType: 'WEEKDAYS', repeatDays: [] })).toEqual([1, 2, 3, 4, 5]);
    expect(weekdaysOf({ repeatType: 'WEEKENDS', repeatDays: [] })).toEqual([6, 7]);
    expect(weekdaysOf({ repeatType: 'CUSTOM', repeatDays: [3, 1, 3] })).toEqual([1, 3]);
  });

  it('respects weekday rules and the active range', () => {
    // 2026-12-10 is a Thursday, 2026-12-12 a Saturday.
    expect(occursOn({ ...base, repeatType: 'WEEKDAYS' }, '2026-12-10')).toBe(true);
    expect(occursOn({ ...base, repeatType: 'WEEKDAYS' }, '2026-12-12')).toBe(false);
    expect(occursOn({ ...base, repeatType: 'WEEKENDS' }, '2026-12-12')).toBe(true);
    expect(occursOn({ ...base, repeatType: 'DAILY' }, '2026-11-30')).toBe(false);
    expect(occursOn({ ...base, repeatType: 'DAILY', activeUntil: '2026-12-05' }, '2026-12-06')).toBe(false);
    expect(occursOn({ ...base, repeatType: 'CUSTOM', repeatDays: [4] }, '2026-12-10')).toBe(true);
  });

  it('detects overlapping slots, including midnight-crossing ones', () => {
    expect(slotsOverlap({ startTime: '06:00', endTime: '07:00' }, { startTime: '06:30', endTime: '07:30' })).toBe(true);
    expect(slotsOverlap({ startTime: '06:00', endTime: '07:00' }, { startTime: '07:00', endTime: '08:00' })).toBe(false);
    expect(slotsOverlap({ startTime: '23:00', endTime: '01:00' }, { startTime: '23:30', endTime: '23:45' })).toBe(true);
    // Yesterday's 22:00–05:30 sleep overlaps today's 05:00 wake-up.
    expect(slotsOverlap({ startTime: '05:00', endTime: '06:00' }, { startTime: '22:00', endTime: '05:30' }, -1)).toBe(true);
    expect(slotsOverlap({ startTime: '06:00', endTime: '07:00' }, { startTime: '22:00', endTime: '05:30' }, -1)).toBe(false);
  });
});
