import { addDays, isoWeekday, isValidDate, plannedMinutes, todayIn, weekBounds, zonedParts, zonedToUtc, monthBounds } from './dates.js';

describe('dates', () => {
  it('validates calendar dates', () => {
    expect(isValidDate('2026-02-28')).toBe(true);
    expect(isValidDate('2026-02-30')).toBe(false);
    expect(isValidDate('2026-2-3')).toBe(false);
  });

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('computes ISO weekdays and week/month bounds', () => {
    expect(isoWeekday('2026-12-13')).toBe(7); // Sunday
    expect(weekBounds('2026-12-10')).toEqual({ start: '2026-12-07', end: '2026-12-13' });
    expect(monthBounds(2026, 2)).toEqual({ start: '2026-02-01', end: '2026-02-28' });
  });

  it('computes planned minutes for normal and midnight-crossing activities', () => {
    expect(plannedMinutes('06:00', '07:00')).toBe(60);
    expect(plannedMinutes('22:00', '05:30')).toBe(450);
  });

  it('converts between UTC and user timezones', () => {
    const now = new Date('2026-12-09T19:00:00Z'); // 00:30 on the 10th in India
    expect(todayIn('Asia/Kolkata', now)).toBe('2026-12-10');
    expect(todayIn('America/New_York', now)).toBe('2026-12-09');
    expect(zonedToUtc('2026-12-10', '06:00', 'Asia/Kolkata').toISOString()).toBe('2026-12-10T00:30:00.000Z');
    // Across a DST change (New York, 2026-03-08).
    expect(zonedToUtc('2026-03-08', '12:00', 'America/New_York').toISOString()).toBe('2026-03-08T16:00:00.000Z');
    expect(zonedParts(new Date('2026-12-10T00:30:00Z'), 'Asia/Kolkata')).toMatchObject({ date: '2026-12-10', minutes: 360 });
  });
});
