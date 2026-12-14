import request from 'supertest';
import { createTestApp, registerUser, type TestContext } from './support/app.js';

describe('Auth (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  it('registers, sets HttpOnly cookies, and returns the current user', async () => {
    const user = await registerUser(ctx.app, 'Asha');
    const me = await user.agent.get('/auth/me').expect(200);
    expect(me.body).toEqual({ data: { user: expect.objectContaining({ name: 'Asha', email: user.email }) } });
    expect(me.body.data.user).not.toHaveProperty('passwordHash');
  });

  it('creates the 11 default categories and default settings', async () => {
    const user = await registerUser(ctx.app);
    const cats = await user.agent.get('/categories').expect(200);
    expect(cats.body.data).toHaveLength(11);
    const settings = await user.agent.get('/settings').expect(200);
    expect(settings.body.data).toMatchObject({ timezone: 'Asia/Kolkata', timeFormat: '12h', theme: 'light' });
  });

  it('rejects duplicate emails case-insensitively', async () => {
    const user = await registerUser(ctx.app);
    const res = await request(ctx.app.getHttpServer())
      .post('/auth/register')
      .send({ name: 'Dup', email: user.email.toUpperCase(), password: 'another-password' })
      .expect(409);
    expect(res.body).toMatchObject({ code: 'EMAIL_TAKEN', message: expect.any(String) });
  });

  it('validates registration input', async () => {
    const res = await request(ctx.app.getHttpServer())
      .post('/auth/register')
      .send({ name: '', email: 'not-an-email', password: 'short', extra: 'x' })
      .expect(400);
    expect(res.body.message).toMatch(/email/i);
  });

  it('logs in with correct credentials and rejects wrong ones', async () => {
    const user = await registerUser(ctx.app);
    const server = ctx.app.getHttpServer();
    const bad = await request(server).post('/auth/login').set('X-Forwarded-For', `192.168.${Math.floor(Math.random()*250)}.${Math.floor(Math.random()*250)}`).send({ email: user.email, password: 'wrong-password' }).expect(401);
    expect(bad.body.message).toBe('Incorrect email or password.');
    const ok = await request(server).post('/auth/login').set('X-Forwarded-For', `192.168.${Math.floor(Math.random()*250)}.${Math.floor(Math.random()*250)}`).send({ email: user.email, password: user.password }).expect(200);
    const cookies = ok.headers['set-cookie'] as unknown as string[];
    expect(cookies.join(';')).toMatch(/pg_at=.*HttpOnly/);
    expect(cookies.join(';')).toMatch(/pg_rt=.*HttpOnly/);
  });

  it('blocks protected routes without a token', async () => {
    await request(ctx.app.getHttpServer()).get('/auth/me').expect(401);
    await request(ctx.app.getHttpServer()).get('/auth/me').set('Cookie', 'pg_at=garbage').expect(401);
  });

  it('rejects an invalid access token and refreshes with rotation', async () => {
    const user = await registerUser(ctx.app);
    // An invalid/expired access cookie is rejected; refresh issues a new pair.
    const server = ctx.app.getHttpServer();
    const login = await request(server).post('/auth/login').set('X-Forwarded-For', `192.168.${Math.floor(Math.random()*250)}.${Math.floor(Math.random()*250)}`).send({ email: user.email, password: user.password });
    const rt = (login.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('pg_rt='))!.split(';')[0];
    await request(server).get('/auth/me').set('Cookie', 'pg_at=expired').expect(401);
    const refreshed = await request(server).post('/auth/refresh').set('Cookie', rt).expect(200);
    expect(refreshed.body).toEqual({ data: { ok: true } });
    const at = (refreshed.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('pg_at='))!.split(';')[0];
    await request(server).get('/auth/me').set('Cookie', at).expect(200);
    // A parallel refresh with the same token within the grace window still succeeds.
    await request(server).post('/auth/refresh').set('Cookie', rt).expect(200);
  });

  it('revokes all sessions when an old refresh token is reused after the grace window', async () => {
    const user = await registerUser(ctx.app);
    const server = ctx.app.getHttpServer();
    const login = await request(server).post('/auth/login').set('X-Forwarded-For', `192.168.${Math.floor(Math.random()*250)}.${Math.floor(Math.random()*250)}`).send({ email: user.email, password: user.password });
    const oldRt = (login.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('pg_rt='))!.split(';')[0];

    const first = await request(server).post('/auth/refresh').set('Cookie', oldRt).expect(200);
    const newRt = (first.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('pg_rt='))!.split(';')[0];

    ctx.clock.advanceMinutes(5);
    await request(server).post('/auth/refresh').set('Cookie', oldRt).expect(401);
    // The legitimately rotated token is now revoked too.
    await request(server).post('/auth/refresh').set('Cookie', newRt).expect(401);
  });

  it('logout revokes the refresh token', async () => {
    const user = await registerUser(ctx.app);
    await user.agent.post('/auth/logout').expect(200);
    await user.agent.post('/auth/refresh').expect(401);
  });

  it('resets a password with a valid token only once', async () => {
    const user = await registerUser(ctx.app);
    const server = ctx.app.getHttpServer();
    const res = await request(server).post('/auth/forgot-password').send({ email: user.email }).expect(200);
    expect(res.body.data.message).toMatch(/If an account exists/);
    // Unknown email gets the same response.
    const unknown = await request(server).post('/auth/forgot-password').send({ email: 'nobody@example.com' }).expect(200);
    expect(unknown.body).toEqual(res.body);

    await request(server).post('/auth/reset-password').send({ token: 'x'.repeat(43), password: 'new-password-123' }).expect(400);

    const token = ctx.mail.lastTokenFor(user.email);
    await request(server).post('/auth/reset-password').send({ token, password: 'new-password-123' }).expect(200);
    // Single use.
    await request(server).post('/auth/reset-password').send({ token, password: 'other-password-123' }).expect(400);
    // Old sessions are revoked; the new password works, the old one does not.
    await user.agent.post('/auth/refresh').expect(401);
    await request(server).post('/auth/login').set('X-Forwarded-For', `192.168.${Math.floor(Math.random()*250)}.${Math.floor(Math.random()*250)}`).send({ email: user.email, password: user.password }).expect(401);
    await request(server).post('/auth/login').set('X-Forwarded-For', `192.168.${Math.floor(Math.random()*250)}.${Math.floor(Math.random()*250)}`).send({ email: user.email, password: 'new-password-123' }).expect(200);
  });

  it('rate limits repeated failed logins for one email', async () => {
    const user = await registerUser(ctx.app);
    const server = ctx.app.getHttpServer();
    for (let i = 0; i < 10; i++) {
      await request(server).post('/auth/login').set('X-Forwarded-For', `192.168.${Math.floor(Math.random()*250)}.${Math.floor(Math.random()*250)}`).send({ email: user.email, password: 'nope-nope' }).expect(401);
    }
    await request(server).post('/auth/login').set('X-Forwarded-For', `192.168.${Math.floor(Math.random()*250)}.${Math.floor(Math.random()*250)}`).send({ email: user.email, password: user.password }).expect(429);
  });
});
