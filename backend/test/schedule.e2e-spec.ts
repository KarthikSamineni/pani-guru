import { categoryId, createTestApp, day, registerUser, type TestContext, type TestUser } from './support/app.js';

// FakeClock starts at 2026-12-10 06:00 Asia/Kolkata (a Thursday).
const TODAY = '2026-12-10';

describe('Recurring + daily schedule (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.app.close();
  });
  beforeEach(() => ctx.clock.set('2026-12-10T00:30:00.000Z'));

  async function createExercise(user: TestUser, extra: Record<string, unknown> = {}) {
    const res = await user.agent
      .post('/recurring-activities')
      .send({ title: 'Exercise', categoryId: await categoryId(user), startTime: '06:00', endTime: '07:00', repeatType: 'DAILY', ...extra })
      .expect(201);
    return res.body.data as { id: string };
  }

  it('Scenario 1: a 6–7 AM recurring activity appears today, tomorrow and next week', async () => {
    const user = await registerUser(ctx.app);
    await createExercise(user);
    for (const date of [TODAY, '2026-12-11', '2026-12-17']) {
      const acts = await day(user, date);
      expect(acts).toHaveLength(1);
      expect(acts[0]).toMatchObject({ title: 'Exercise', startTime: '06:00', endTime: '07:00', status: 'PENDING' });
    }
  });

  it('generates beyond the rolling window on demand, without duplicates, and never in the past', async () => {
    const user = await registerUser(ctx.app);
    await createExercise(user);
    expect(await day(user, '2027-06-30')).toHaveLength(1); // > 90 days ahead
    expect(await day(user, '2027-06-30')).toHaveLength(1); // second call: still one
    expect(await day(user, '2026-12-09')).toHaveLength(0); // before creation
  });

  it('respects weekday rules and active ranges', async () => {
    const user = await registerUser(ctx.app);
    await createExercise(user, { repeatType: 'WEEKDAYS', activeUntil: '2026-12-31' });
    expect(await day(user, '2026-12-12')).toHaveLength(0); // Saturday
    expect(await day(user, '2026-12-14')).toHaveLength(1); // Monday
    expect(await day(user, '2027-01-04')).toHaveLength(0); // after activeUntil
    const custom = await registerUser(ctx.app);
    await createExercise(custom, { repeatType: 'CUSTOM', repeatDays: [6, 7] });
    expect(await day(custom, '2026-12-12')).toHaveLength(1);
    expect(await day(custom, '2026-12-11')).toHaveLength(0);
  });

  it('Scenario 2: moving Dec 10 to 7–8 AM leaves Dec 11 and the template unchanged', async () => {
    const user = await registerUser(ctx.app);
    const template = await createExercise(user);
    const [dec10] = await day(user, TODAY);
    const moved = await user.agent.patch(`/daily-activities/${dec10.id}`).send({ startTime: '07:00', endTime: '08:00' }).expect(200);
    expect(moved.body.data).toMatchObject({ id: dec10.id, startTime: '07:00', endTime: '08:00', isModified: true });

    expect((await day(user, '2026-12-11'))[0]).toMatchObject({ startTime: '06:00', endTime: '07:00' });
    const t = await user.agent.get(`/recurring-activities/${template.id}`).expect(200);
    expect(t.body.data).toMatchObject({ startTime: '06:00', endTime: '07:00' });
    expect(await day(user, TODAY)).toHaveLength(1); // moved, not duplicated
  });

  it('6–7 AM activities can be resized, completed, skipped and deleted for one date only', async () => {
    const user = await registerUser(ctx.app);
    await createExercise(user);
    const [a] = await day(user, TODAY);
    await user.agent.patch(`/daily-activities/${a.id}`).send({ endTime: '06:30' }).expect(200);
    await user.agent.patch(`/daily-activities/${a.id}/complete`).send({}).expect(200);
    const [b] = await day(user, '2026-12-11');
    await user.agent.patch(`/daily-activities/${b.id}/skip`).send({ reason: 'Rain' }).expect(200);
    const [c] = await day(user, '2026-12-12');
    await user.agent.delete(`/daily-activities/${c.id}`).expect(200);

    expect((await day(user, TODAY))[0]).toMatchObject({ status: 'COMPLETED', endTime: '06:30' });
    expect((await day(user, '2026-12-11'))[0]).toMatchObject({ status: 'SKIPPED' });
    expect(await day(user, '2026-12-12')).toHaveLength(0);
    // Deleted day is not re-generated, and other days remain.
    expect(await day(user, '2026-12-12')).toHaveLength(0);
    expect((await day(user, '2026-12-13'))[0]).toMatchObject({ startTime: '06:00', endTime: '07:00', status: 'PENDING' });
    // The template still exists.
    const list = await user.agent.get('/recurring-activities').expect(200);
    expect(list.body.data).toHaveLength(1);
  });

  it('Scenario 5: template changes update untouched upcoming days only', async () => {
    const user = await registerUser(ctx.app);
    const template = await createExercise(user);
    // History: complete today; edit Dec 11 manually.
    const [today] = await day(user, TODAY);
    await user.agent.patch(`/daily-activities/${today.id}/complete`).send({}).expect(200);
    const [dec11] = await day(user, '2026-12-11');
    await user.agent.patch(`/daily-activities/${dec11.id}`).send({ startTime: '05:00', endTime: '05:45' }).expect(200);

    ctx.clock.set('2026-12-10T10:30:00.000Z'); // later the same day
    await user.agent
      .patch(`/recurring-activities/${template.id}`)
      .send({ startTime: '06:30', endTime: '07:30', title: 'Morning exercise' })
      .expect(200);

    expect((await day(user, TODAY))[0]).toMatchObject({ title: 'Exercise', startTime: '06:00', status: 'COMPLETED' });
    expect((await day(user, '2026-12-11'))[0]).toMatchObject({ title: 'Exercise', startTime: '05:00' });
    expect((await day(user, '2026-12-12'))[0]).toMatchObject({ title: 'Morning exercise', startTime: '06:30', endTime: '07:30' });
    expect((await day(user, '2027-02-01'))[0]).toMatchObject({ title: 'Morning exercise', startTime: '06:30' });
  });

  it('FUTURE_ONLY leaves already generated days alone', async () => {
    const user = await registerUser(ctx.app);
    const template = await createExercise(user);
    await user.agent
      .patch(`/recurring-activities/${template.id}`)
      .send({ startTime: '08:00', endTime: '09:00', applyTo: 'FUTURE_ONLY' })
      .expect(200);
    expect((await day(user, '2026-12-12'))[0]).toMatchObject({ startTime: '06:00' });
  });

  it('changing repeat days removes untouched days that no longer match and adds new ones', async () => {
    const user = await registerUser(ctx.app);
    const template = await createExercise(user, { repeatType: 'WEEKDAYS' });
    await user.agent.patch(`/recurring-activities/${template.id}`).send({ repeatType: 'WEEKENDS' }).expect(200);
    expect(await day(user, '2026-12-14')).toHaveLength(0); // Monday
    expect(await day(user, '2026-12-12')).toHaveLength(1); // Saturday
  });

  it('deactivating stops generation, removes untouched upcoming days and keeps history', async () => {
    const user = await registerUser(ctx.app);
    const template = await createExercise(user);
    const [today] = await day(user, TODAY);
    await user.agent.patch(`/daily-activities/${today.id}/complete`).send({}).expect(200);
    await user.agent.delete(`/recurring-activities/${template.id}`).expect(200);
    expect((await day(user, TODAY))[0]).toMatchObject({ status: 'COMPLETED' });
    expect(await day(user, '2026-12-11')).toHaveLength(0);
    expect(await day(user, '2027-05-01')).toHaveLength(0);
    const all = await user.agent.get('/recurring-activities?includeInactive=true').expect(200);
    expect(all.body.data[0]).toMatchObject({ isActive: false });
  });

  it('warns about overlaps and allows confirming', async () => {
    const user = await registerUser(ctx.app);
    await createExercise(user);
    const cat = await categoryId(user, 'Personal');
    const body = { title: 'Call', categoryId: cat, activityDate: TODAY, startTime: '06:30', endTime: '06:45' };
    const warn = await user.agent.post('/daily-activities').send(body).expect(409);
    expect(warn.body).toMatchObject({ code: 'OVERLAP' });
    expect(warn.body.details.overlaps[0]).toMatchObject({ title: 'Exercise' });
    await user.agent.post('/daily-activities').send({ ...body, confirmOverlap: true }).expect(201);

    const tpl = await user.agent
      .post('/recurring-activities')
      .send({ title: 'Yoga', categoryId: cat, startTime: '06:30', endTime: '07:15', repeatType: 'DAILY' })
      .expect(409);
    expect(tpl.body.code).toBe('OVERLAP');
  });

  it('one-time activities exist only on their date, in chronological order', async () => {
    const user = await registerUser(ctx.app);
    await createExercise(user);
    const cat = await categoryId(user, 'Health & Wellness');
    await user.agent
      .post('/daily-activities')
      .send({ title: 'Doctor', categoryId: cat, activityDate: TODAY, startTime: '05:00', endTime: '05:30' })
      .expect(201);
    expect((await day(user, TODAY)).map((a) => a.title)).toEqual(['Doctor', 'Exercise']);
    expect((await day(user, '2026-12-11')).map((a) => a.title)).toEqual(['Exercise']);
  });

  it('supports activities that cross midnight', async () => {
    const user = await registerUser(ctx.app);
    const res = await user.agent
      .post('/recurring-activities')
      .send({ title: 'Sleep', categoryId: await categoryId(user, 'Personal'), startTime: '22:00', endTime: '05:30', repeatType: 'DAILY' })
      .expect(201);
    expect(res.body.data).toMatchObject({ startTime: '22:00', endTime: '05:30' });
    const body = await user.agent.get('/daily-activities').query({ date: TODAY }).expect(200);
    expect(body.body.data.summary.plannedMinutes).toBe(450);
    // Tomorrow's 05:00 wake-up overlaps tonight's sleep.
    const warn = await user.agent
      .post('/daily-activities')
      .send({ title: 'Wake up', categoryId: await categoryId(user, 'Personal'), activityDate: '2026-12-11', startTime: '05:00', endTime: '05:15' })
      .expect(409);
    expect(warn.body.code).toBe('OVERLAP');
  });

  it('shows last night’s overnight activity as carry-over on the next day, without counting it twice', async () => {
    const user = await registerUser(ctx.app);
    const personal = await categoryId(user, 'Personal');
    await user.agent
      .post('/recurring-activities')
      .send({ title: 'Sleep', categoryId: personal, startTime: '22:00', endTime: '06:00', repeatType: 'DAILY' })
      .expect(201);
    await user.agent
      .post('/daily-activities')
      .send({ title: 'Late movie', categoryId: personal, activityDate: TODAY, startTime: '20:00', endTime: '21:30' })
      .expect(201);

    const next = (await user.agent.get('/daily-activities').query({ date: '2026-12-11' }).expect(200)).body.data;
    // Only the midnight-crossing activity from Dec 10 carries over.
    expect(next.carryOver).toHaveLength(1);
    expect(next.carryOver[0]).toMatchObject({ title: 'Sleep', activityDate: TODAY, startTime: '22:00', endTime: '06:00' });
    // Dec 11's own sleep is in activities; summary counts only Dec 11's rows.
    expect(next.activities.map((a: { title: string }) => a.title)).toEqual(['Sleep']);
    expect(next.summary.total).toBe(1);

    // Cancelled or deleted overnight activities do not carry over.
    await user.agent.patch(`/daily-activities/${next.carryOver[0].id}/cancel`).expect(200);
    const after = (await user.agent.get('/daily-activities').query({ date: '2026-12-11' }).expect(200)).body.data;
    expect(after.carryOver).toHaveLength(0);

    // The first day has nothing before it.
    const first = (await user.agent.get('/daily-activities').query({ date: TODAY }).expect(200)).body.data;
    expect(first.carryOver).toEqual([]);
  });

  it('supports activities without a set time and adding a time later', async () => {
    const user = await registerUser(ctx.app);
    const cat = await categoryId(user);
    await createExercise(user); // 06:00–07:00 every day

    // No time: allowed, never an overlap, planned time 0.
    const created = await user.agent
      .post('/daily-activities')
      .send({ title: 'Call the bank', categoryId: cat, activityDate: TODAY })
      .expect(201);
    expect(created.body.data).toMatchObject({ startTime: null, endTime: null, plannedMinutes: 0 });
    const id = created.body.data.id as string;
    let view = (await user.agent.get('/daily-activities').query({ date: TODAY }).expect(200)).body.data;
    expect(view.summary).toMatchObject({ total: 2, plannedMinutes: 60 });
    // Timed first, untimed last.
    expect(view.activities.map((a: { title: string }) => a.title)).toEqual(['Exercise', 'Call the bank']);

    // Only one of the two times is rejected.
    await user.agent.post('/daily-activities').send({ title: 'Half', categoryId: cat, activityDate: TODAY, startTime: '09:00' }).expect(400);
    await user.agent.patch(`/daily-activities/${id}`).send({ startTime: '09:00' }).expect(400);

    // Adding a time later goes through the overlap check like any timed activity.
    const clash = await user.agent.patch(`/daily-activities/${id}`).send({ startTime: '06:30', endTime: '07:30' }).expect(409);
    expect(clash.body.code).toBe('OVERLAP');
    const timed = await user.agent.patch(`/daily-activities/${id}`).send({ startTime: '09:00', endTime: '09:30' }).expect(200);
    expect(timed.body.data).toMatchObject({ startTime: '09:00', endTime: '09:30', plannedMinutes: 30 });

    // And can be cleared again.
    const cleared = await user.agent.patch(`/daily-activities/${id}`).send({ startTime: null, endTime: null }).expect(200);
    expect(cleared.body.data).toMatchObject({ startTime: null, endTime: null });

    // Manual time and completion work without a time.
    await user.agent.post(`/daily-activities/${id}/time-entry`).send({ minutes: 15 }).expect(201);
    await user.agent.patch(`/daily-activities/${id}/complete`).send({}).expect(200);
    view = (await user.agent.get('/reports/daily').query({ date: TODAY }).expect(200)).body.data;
    expect(view.completedOutsideSchedule).toEqual([]);
    expect(view.summary.completed).toBe(1);
  });

  it('regular activities can have no set time; each day can get its own time', async () => {
    const user = await registerUser(ctx.app);
    await user.agent
      .post('/recurring-activities')
      .send({ title: 'Read', categoryId: await categoryId(user), repeatType: 'DAILY' })
      .expect(201);
    const [today] = await day(user, TODAY);
    expect(today).toMatchObject({ title: 'Read', startTime: null, endTime: null });
    await user.agent.patch(`/daily-activities/${today.id}`).send({ startTime: '21:00', endTime: '21:30' }).expect(200);
    const [tomorrow] = await day(user, '2026-12-11');
    expect(tomorrow).toMatchObject({ startTime: null, endTime: null });
    // A timed template next to an untimed one never overlaps.
    await user.agent
      .post('/recurring-activities')
      .send({ title: 'Walk', categoryId: await categoryId(user), startTime: '21:00', endTime: '22:00', repeatType: 'DAILY' })
      .expect(201);
  });

  it('loads the regular schedule into a day: restores removed and adds missing activities', async () => {
    const user = await registerUser(ctx.app);
    const { id: exerciseId } = await createExercise(user);
    const [exercise] = await day(user, TODAY);
    await user.agent.delete(`/daily-activities/${exercise.id}`).expect(200);
    expect(await day(user, TODAY)).toHaveLength(0);

    // Restores the deleted day; nothing to add.
    let res = await user.agent.post('/daily-activities/load-regular').send({ date: TODAY }).expect(200);
    expect(res.body.data).toEqual({ added: 0, restored: 1 });
    expect((await day(user, TODAY)).map((a) => a.title)).toEqual(['Exercise']);

    // Running it again changes nothing.
    res = await user.agent.post('/daily-activities/load-regular').send({ date: TODAY }).expect(200);
    expect(res.body.data).toEqual({ added: 0, restored: 0 });

    // Deactivated activities are not loaded; past dates are refused.
    await user.agent.delete(`/recurring-activities/${exerciseId}`).expect(200);
    res = await user.agent.post('/daily-activities/load-regular').send({ date: TODAY }).expect(200);
    expect(res.body.data).toEqual({ added: 0, restored: 0 });
    await user.agent.post('/daily-activities/load-regular').send({ date: '2026-12-09' }).expect(400);
  });

  it('permanently deletes only inactive regular activities and keeps their history', async () => {
    const user = await registerUser(ctx.app);
    const { id } = await createExercise(user);
    const [today] = await day(user, TODAY);
    await user.agent.patch(`/daily-activities/${today.id}/complete`).send({}).expect(200);

    const still = await user.agent.delete(`/recurring-activities/${id}/permanent`).expect(409);
    expect(still.body.code).toBe('STILL_ACTIVE');

    await user.agent.delete(`/recurring-activities/${id}`).expect(200);
    await user.agent.delete(`/recurring-activities/${id}/permanent`).expect(200);
    await user.agent.get(`/recurring-activities/${id}`).expect(404);
    const list = await user.agent.get('/recurring-activities').query({ includeInactive: true }).expect(200);
    expect(list.body.data).toEqual([]);
    // Completed history stays, now as a one-off.
    const [kept] = await day(user, TODAY);
    expect(kept).toMatchObject({ title: 'Exercise', status: 'COMPLETED', recurringActivityId: null });
  });

  it('reopens a completed activity', async () => {
    const user = await registerUser(ctx.app);
    await createExercise(user);
    const [a] = await day(user, TODAY);
    await user.agent.patch(`/daily-activities/${a.id}/complete`).send({}).expect(200);
    const r = await user.agent.patch(`/daily-activities/${a.id}/reopen`).expect(200);
    expect(r.body.data).toMatchObject({ status: 'PENDING', completionTime: null });
  });

  it('isolates users: no access to another user’s activities, templates or categories', async () => {
    const alice = await registerUser(ctx.app, 'Alice');
    const bob = await registerUser(ctx.app, 'Bob');
    const tpl = await createExercise(alice);
    const [a] = await day(alice, TODAY);

    expect(await day(bob, TODAY)).toHaveLength(0);
    await bob.agent.get(`/recurring-activities/${tpl.id}`).expect(404);
    await bob.agent.patch(`/recurring-activities/${tpl.id}`).send({ title: 'x' }).expect(404);
    await bob.agent.delete(`/recurring-activities/${tpl.id}`).expect(404);
    await bob.agent.patch(`/daily-activities/${a.id}`).send({ title: 'x' }).expect(404);
    await bob.agent.patch(`/daily-activities/${a.id}/complete`).send({}).expect(404);
    await bob.agent.delete(`/daily-activities/${a.id}`).expect(404);
    await bob.agent.post(`/daily-activities/${a.id}/timer/start`).expect(404);
    await bob.agent.get(`/daily-activities/${a.id}/time-sessions`).expect(404);
    // Bob cannot use Alice's category either.
    const aliceCat = await categoryId(alice, 'Personal');
    await bob.agent
      .post('/daily-activities')
      .send({ title: 'x', categoryId: aliceCat, activityDate: TODAY, startTime: '10:00', endTime: '11:00' })
      .expect(400);
    await bob.agent.patch(`/categories/${aliceCat}`).send({ name: 'hacked' }).expect(404);
    // Alice is unaffected.
    expect((await day(alice, TODAY))[0]).toMatchObject({ title: 'Exercise', status: 'PENDING' });
  });

  it('validates input', async () => {
    const user = await registerUser(ctx.app);
    await user.agent.get('/daily-activities').query({ date: '2026-02-30' }).expect(400);
    await user.agent
      .post('/recurring-activities')
      .send({ title: 'x', categoryId: await categoryId(user), startTime: '6am', endTime: '07:00', repeatType: 'DAILY' })
      .expect(400);
    await user.agent
      .post('/recurring-activities')
      .send({ title: 'x', categoryId: await categoryId(user), startTime: '06:00', endTime: '06:00', repeatType: 'DAILY' })
      .expect(400);
    await user.agent
      .post('/recurring-activities')
      .send({ title: 'x', categoryId: await categoryId(user), startTime: '06:00', endTime: '07:00', repeatType: 'CUSTOM', repeatDays: [] })
      .expect(400);
  });
});
