import { categoryId, createTestApp, day, registerUser, type TestContext, type TestUser } from './support/app.js';

const TODAY = '2026-12-10';

describe('Time tracking (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.app.close();
  });
  beforeEach(() => ctx.clock.set('2026-12-10T00:30:00.000Z'));

  async function oneTime(user: TestUser, title: string, start = '09:00', end = '10:00') {
    const res = await user.agent
      .post('/daily-activities')
      .send({ title, categoryId: await categoryId(user, 'Learning'), activityDate: TODAY, startTime: start, endTime: end, confirmOverlap: true })
      .expect(201);
    return res.body.data as { id: string };
  }

  it('Scenario 3: 10 min, pause 5, resume, 20 more = 30 minutes', async () => {
    const user = await registerUser(ctx.app);
    const a = await oneTime(user, 'Study');
    const started = await user.agent.post(`/daily-activities/${a.id}/timer/start`).expect(200);
    expect(started.body.data).toMatchObject({ status: 'IN_PROGRESS', timer: { state: 'RUNNING' } });

    ctx.clock.advanceMinutes(10);
    const paused = await user.agent.post(`/daily-activities/${a.id}/timer/pause`).expect(200);
    expect(paused.body.data).toMatchObject({ actualSeconds: 600, timer: { state: 'PAUSED' } });

    ctx.clock.advanceMinutes(5);
    expect((await day(user, TODAY))[0].actualSeconds).toBe(600); // paused time not counted
    await user.agent.post(`/daily-activities/${a.id}/timer/resume`).expect(200);

    ctx.clock.advanceMinutes(20);
    const stopped = await user.agent.post(`/daily-activities/${a.id}/timer/stop`).expect(200);
    expect(stopped.body.data.actualSeconds).toBe(1800);

    const sessions = await user.agent.get(`/daily-activities/${a.id}/time-sessions`).expect(200);
    expect(sessions.body.data.map((s: { durationSeconds: number }) => s.durationSeconds)).toEqual([600, 1200]);
  });

  it('a running timer survives refresh (state comes from the server)', async () => {
    const user = await registerUser(ctx.app);
    const a = await oneTime(user, 'Read');
    await user.agent.post(`/daily-activities/${a.id}/timer/start`).expect(200);
    ctx.clock.advanceMinutes(7);
    const active = await user.agent.get('/time-tracking/active').expect(200);
    expect(active.body.data.activity).toMatchObject({ id: a.id, actualSeconds: 420, timer: { state: 'RUNNING' } });
  });

  it('allows only one running timer per user', async () => {
    const user = await registerUser(ctx.app);
    const a = await oneTime(user, 'A');
    const b = await oneTime(user, 'B', '11:00', '12:00');
    await user.agent.post(`/daily-activities/${a.id}/timer/start`).expect(200);
    const res = await user.agent.post(`/daily-activities/${b.id}/timer/start`).expect(409);
    expect(res.body).toMatchObject({ code: 'TIMER_RUNNING', message: expect.stringContaining('"A"') });
    await user.agent.post(`/daily-activities/${a.id}/timer/start`).expect(409);
  });

  it('parallel start requests produce exactly one running timer', async () => {
    const user = await registerUser(ctx.app);
    const a = await oneTime(user, 'A');
    const b = await oneTime(user, 'B', '11:00', '12:00');
    const results = await Promise.all([
      user.agent.post(`/daily-activities/${a.id}/timer/start`),
      user.agent.post(`/daily-activities/${b.id}/timer/start`),
    ]);
    expect(results.map((r) => r.status).sort((x, y) => x - y)).toEqual([200, 409]);
  });

  it('completing stops the timer and records completion time; manual adjustments are recorded', async () => {
    const user = await registerUser(ctx.app);
    const a = await oneTime(user, 'Work');
    await user.agent.post(`/daily-activities/${a.id}/timer/start`).expect(200);
    ctx.clock.advanceMinutes(25);
    const done = await user.agent.patch(`/daily-activities/${a.id}/complete`).send({ actualMinutes: 20 }).expect(200);
    expect(done.body.data).toMatchObject({ status: 'COMPLETED', actualSeconds: 1200, timer: { state: 'IDLE' } });
    expect(done.body.data.completionTime).toBe('2026-12-10T00:55:00.000Z');
    const sessions = await user.agent.get(`/daily-activities/${a.id}/time-sessions`).expect(200);
    expect(sessions.body.data.map((s: { source: string; durationSeconds: number }) => [s.source, s.durationSeconds])).toEqual([
      ['TIMER', 1500],
      ['MANUAL', -300],
    ]);
    // Cannot start a completed activity without reopening.
    await user.agent.post(`/daily-activities/${a.id}/timer/start`).expect(409);
  });

  it('supports manual time entries and corrections', async () => {
    const user = await registerUser(ctx.app);
    const a = await oneTime(user, 'Reading');
    const added = await user.agent.post(`/daily-activities/${a.id}/time-entry`).send({ minutes: 35 }).expect(201);
    expect(added.body.data.actualSeconds).toBe(2100);
    const [s] = (await user.agent.get(`/daily-activities/${a.id}/time-sessions`)).body.data;
    expect(s).toMatchObject({ source: 'MANUAL', startedAt: '2026-12-10T03:30:00.000Z' }); // 09:00 IST
    await user.agent.patch(`/time-sessions/${s.id}`).send({ minutes: 40 }).expect(200);
    expect((await day(user, TODAY))[0].actualSeconds).toBe(2400);
    await user.agent.delete(`/time-sessions/${s.id}`).expect(200);
    expect((await day(user, TODAY))[0].actualSeconds).toBe(0);
    await user.agent.post(`/daily-activities/${a.id}/time-entry`).send({ minutes: 0 }).expect(400);
  });

  it('skipping or deleting an activity stops its running timer', async () => {
    const user = await registerUser(ctx.app);
    const a = await oneTime(user, 'Gym');
    await user.agent.post(`/daily-activities/${a.id}/timer/start`).expect(200);
    await user.agent.patch(`/daily-activities/${a.id}/skip`).send({ reason: 'Tired' }).expect(200);
    expect((await user.agent.get('/time-tracking/active')).body.data.activity).toBeNull();

    const b = await oneTime(user, 'Walk', '18:00', '18:30');
    await user.agent.post(`/daily-activities/${b.id}/timer/start`).expect(200);
    await user.agent.delete(`/daily-activities/${b.id}`).expect(200);
    expect((await user.agent.get('/time-tracking/active')).body.data.activity).toBeNull();
  });
});
