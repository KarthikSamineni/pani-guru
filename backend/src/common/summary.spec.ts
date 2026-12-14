import { summarize } from './summary.js';

const item = (status: Parameters<typeof summarize>[0][number]['status'], planned = 60, actual = 0) => ({
  status,
  plannedMinutes: planned,
  actualSeconds: actual,
});

describe('summarize', () => {
  it('matches the spec example: 5 activities, 3 completed, 1 skipped, 1 pending = 60%', () => {
    const s = summarize([item('COMPLETED'), item('COMPLETED'), item('COMPLETED'), item('SKIPPED'), item('PENDING')]);
    expect(s).toMatchObject({ total: 5, completed: 3, skipped: 1, pending: 1, completionPercent: 60 });
  });

  it('matches the dashboard example: 12 activities, 8 completed = 66.67%', () => {
    const list = [
      ...Array.from({ length: 8 }, () => item('COMPLETED')),
      ...Array.from({ length: 3 }, () => item('PENDING')),
      item('SKIPPED'),
    ];
    expect(summarize(list).completionPercent).toBe(66.67);
  });

  it('excludes cancelled from the denominator and planned time; sums actual time', () => {
    const s = summarize([item('COMPLETED', 30, 600), item('CANCELLED', 60, 0), item('IN_PROGRESS', 45, 120)]);
    expect(s.completionPercent).toBe(50);
    expect(s.plannedMinutes).toBe(75);
    expect(s.actualSeconds).toBe(720);
    expect(s.inProgress).toBe(1);
  });

  it('returns 0% for an empty day', () => {
    expect(summarize([]).completionPercent).toBe(0);
  });
});
