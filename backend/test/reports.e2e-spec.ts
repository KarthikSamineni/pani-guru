import { categoryId, createTestApp, day, registerUser, type TestContext } from './support/app.js';

const TODAY = '2026-12-10';

describe('Reports, journal, search, settings (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.app.close();
  });
  beforeEach(() => ctx.clock.set('2026-12-10T12:30:00.000Z')); // 18:00 IST

  it('Scenario 4: 5 activities, 3 completed, 1 skipped, 1 pending → 60%', async () => {
    const user = await registerUser(ctx.app);
    const cat = await categoryId(user, 'Office Work');
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) {
      const res = await user.agent
        .post('/daily-activities')
        .send({ title: `Task ${i}`, categoryId: cat, activityDate: TODAY, startTime: `1${i}:00`, endTime: `1${i}:30` })
        .expect(201);
      ids.push(res.body.data.id);
    }
    for (const id of ids.slice(0, 3)) await user.agent.patch(`/daily-activities/${id}/complete`).send({}).expect(200);
    await user.agent.patch(`/daily-activities/${ids[3]}/skip`).send({}).expect(200);
    await user.agent.post(`/daily-activities/${ids[0]}/time-entry`).send({ minutes: 45 }).expect(201);

    const r = await user.agent.get('/reports/daily').query({ date: TODAY }).expect(200);
    expect(r.body.data.summary).toMatchObject({ total: 5, completed: 3, skipped: 1, pending: 1, completionPercent: 60, plannedMinutes: 150, actualSeconds: 2700 });
    expect(r.body.data.notCompleted).toHaveLength(1);
    expect(r.body.data.byCategory[0]).toMatchObject({ name: 'Office Work', actualSeconds: 2700, percent: 100 });
    // Completed at 18:00 IST, outside 10:00–12:30 slots.
    expect(r.body.data.completedOutsideSchedule).toHaveLength(3);

    const week = await user.agent.get('/reports/weekly').query({ startDate: '2026-12-07', endDate: '2026-12-13' }).expect(200);
    expect(week.body.data).toMatchObject({ statsThrough: TODAY, averageDailyCompletion: 60, bestDay: { date: TODAY } });
    expect(week.body.data.days).toHaveLength(4);

    const month = await user.agent.get('/reports/monthly').query({ month: 12, year: 2026 }).expect(200);
    expect(month.body.data.summary.completed).toBe(3);

    const cats = await user.agent.get('/reports/category').query({ startDate: '2026-12-01', endDate: '2026-12-31' }).expect(200);
    expect(cats.body.data.categories[0].name).toBe('Office Work');

    const csv = await user.agent.get('/reports/export').query({ type: 'csv', period: 'daily', date: TODAY }).expect(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.headers['content-disposition']).toContain('pani-guru-daily-2026-12-10.csv');
    expect(csv.text.split('\r\n')[0]).toContain('Date,Activity,Category,Status');
    expect(csv.text).toContain('Completion %,60');
  });

  it('activity-wise report for a recurring activity', async () => {
    const user = await registerUser(ctx.app);
    ctx.clock.set('2026-12-08T12:30:00.000Z');
    const tpl = await user.agent
      .post('/recurring-activities')
      .send({ title: 'Reading', categoryId: await categoryId(user, 'Reading'), startTime: '21:00', endTime: '21:30', repeatType: 'DAILY' })
      .expect(201);
    const [d8] = await day(user, '2026-12-08');
    await user.agent.post(`/daily-activities/${d8.id}/time-entry`).send({ minutes: 30 }).expect(201);
    await user.agent.patch(`/daily-activities/${d8.id}/complete`).send({}).expect(200);
    const [d9] = await day(user, '2026-12-09');
    await user.agent.patch(`/daily-activities/${d9.id}/skip`).send({}).expect(200);
    ctx.clock.set('2026-12-10T12:30:00.000Z');

    const r = await user.agent.get(`/reports/activity/${tpl.body.data.id}`).expect(200);
    expect(r.body.data).toMatchObject({ scheduled: 3, completed: 1, skipped: 1, totalActualSeconds: 1800, averageActualSeconds: 1800 });
    expect(r.body.data.history.map((h: { activityDate: string }) => h.activityDate)).toEqual(['2026-12-10', '2026-12-09', '2026-12-08']);
  });

  it('rejects invalid report ranges', async () => {
    const user = await registerUser(ctx.app);
    await user.agent.get('/reports/weekly').query({ startDate: '2026-12-10', endDate: '2026-12-01' }).expect(400);
    await user.agent.get('/reports/range').query({ startDate: '2024-01-01', endDate: '2026-12-01' }).expect(400);
  });

  it('journal: one entry per day, editable', async () => {
    const user = await registerUser(ctx.app);
    expect((await user.agent.get(`/journals/${TODAY}`).expect(200)).body.data).toBeNull();
    await user.agent.post('/journals').send({ journalDate: TODAY, wentWell: 'Shipped', dailyRating: 4, mood: 'Calm' }).expect(201);
    await user.agent.post('/journals').send({ journalDate: TODAY }).expect(409);
    const upd = await user.agent.patch(`/journals/${TODAY}`).send({ improvements: 'Sleep earlier', energyLevel: 3 }).expect(200);
    expect(upd.body.data).toMatchObject({ wentWell: 'Shipped', improvements: 'Sleep earlier', dailyRating: 4, energyLevel: 3 });
    await user.agent.post('/journals').send({ journalDate: '2026-12-09', dailyRating: 9 }).expect(400);
    const other = await registerUser(ctx.app);
    expect((await other.agent.get(`/journals/${TODAY}`).expect(200)).body.data).toBeNull();
  });

  it('search filters by name, status and date with pagination', async () => {
    const user = await registerUser(ctx.app);
    const cat = await categoryId(user, 'Personal');
    for (const [title, date] of [['Shopping', '2026-12-08'], ['Shopping', TODAY], ['Meeting', TODAY]]) {
      await user.agent.post('/daily-activities').send({ title, categoryId: cat, activityDate: date, startTime: '10:00', endTime: '10:30', confirmOverlap: true }).expect(201);
    }
    const r = await user.agent.get('/daily-activities/search').query({ q: 'shop', pageSize: 1 }).expect(200);
    expect(r.body.data).toMatchObject({ total: 2, page: 1, pageSize: 1 });
    expect(r.body.data.items[0]).toMatchObject({ title: 'Shopping', activityDate: TODAY });
    const pending = await user.agent.get('/daily-activities/search').query({ status: 'PENDING', from: TODAY, to: TODAY }).expect(200);
    expect(pending.body.data.total).toBe(2);
  });

  it('settings update profile, timezone and preferences', async () => {
    const user = await registerUser(ctx.app);
    const r = await user.agent
      .patch('/settings')
      .send({ name: 'Renamed', timezone: 'America/New_York', timeFormat: '24h', theme: 'dark', notificationsEnabled: true, reminderMinutesBefore: 10 })
      .expect(200);
    expect(r.body.data).toMatchObject({ name: 'Renamed', timezone: 'America/New_York', timeFormat: '24h', theme: 'dark' });
    await user.agent.patch('/settings').send({ timezone: 'Mars/Olympus' }).expect(400);
    // "Today" follows the new timezone: 12:30 UTC is 07:30 in New York on Dec 10.
    const d = await user.agent.get('/daily-activities').query({ date: TODAY }).expect(200);
    expect(d.body.data.today).toBe(TODAY);
    expect(d.body.data.timezone).toBe('America/New_York');
  });
});
