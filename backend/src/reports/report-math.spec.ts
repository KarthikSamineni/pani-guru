import type { DailyActivityView } from '../daily-activities/activity-query.service.js';
import { byCategory, completedOutsideSchedule, rangeStats, toCsv } from './report-math.js';

function act(p: Partial<DailyActivityView> & Pick<DailyActivityView, 'activityDate' | 'status'>): DailyActivityView {
  return {
    id: Math.random().toString(),
    recurringActivityId: null,
    title: 'Task',
    description: null,
    notes: null,
    category: { id: 'c1', name: 'Work', color: '#2563EB' },
    startTime: '09:00',
    endTime: '10:00',
    plannedMinutes: 60,
    isModified: false,
    completionTime: null,
    skipReason: null,
    actualSeconds: 0,
    timer: { state: 'IDLE', runningSince: null },
    ...p,
  };
}

describe('report math', () => {
  it('computes category shares of actual time', () => {
    const cats = byCategory([
      act({ activityDate: '2026-12-10', status: 'COMPLETED', actualSeconds: 3000 }),
      act({ activityDate: '2026-12-10', status: 'COMPLETED', actualSeconds: 1000, category: { id: 'c2', name: 'Fit', color: '#16A34A' } }),
    ]);
    expect(cats.map((c) => [c.name, c.percent])).toEqual([
      ['Work', 75],
      ['Fit', 25],
    ]);
  });

  it('finds completions outside the scheduled slot in the user timezone', () => {
    const items = [
      act({ activityDate: '2026-12-10', status: 'COMPLETED', completionTime: '2026-12-10T04:00:00.000Z' }), // 09:30 IST, inside
      act({ activityDate: '2026-12-10', status: 'COMPLETED', completionTime: '2026-12-10T10:00:00.000Z' }), // 15:30 IST, outside
    ];
    expect(completedOutsideSchedule(items, 'Asia/Kolkata')).toHaveLength(1);
  });

  it('builds range stats: best/worst day, averages, skipped and time-consuming lists; ignores future days', () => {
    const items = [
      act({ activityDate: '2026-12-07', status: 'COMPLETED', actualSeconds: 3600, title: 'Gym' }),
      act({ activityDate: '2026-12-07', status: 'COMPLETED', actualSeconds: 600, title: 'Read' }),
      act({ activityDate: '2026-12-08', status: 'SKIPPED', title: 'Gym' }),
      act({ activityDate: '2026-12-08', status: 'COMPLETED', actualSeconds: 1200, title: 'Read' }),
      act({ activityDate: '2026-12-12', status: 'PENDING', title: 'Future' }),
    ];
    const s = rangeStats(items, '2026-12-07', '2026-12-13', '2026-12-08');
    expect(s.statsThrough).toBe('2026-12-08');
    expect(s.days).toHaveLength(2);
    expect(s.summary).toMatchObject({ total: 4, completed: 3, skipped: 1 });
    expect(s.bestDay?.date).toBe('2026-12-07');
    expect(s.worstDay?.date).toBe('2026-12-08');
    expect(s.averageDailyCompletion).toBe(75);
    expect(s.averageActualSecondsPerDay).toBe(2700);
    expect(s.mostSkipped).toEqual([{ title: 'Gym', count: 1 }]);
    expect(s.mostTimeConsuming[0]).toEqual({ title: 'Gym', actualSeconds: 3600 });
  });

  it('escapes CSV and neutralises formulas', () => {
    expect(toCsv([['a,b', 'say "hi"', '=SUM(A1)', 5, null]])).toBe('"a,b","say ""hi""",\'=SUM(A1),5,\r\n');
  });
});
