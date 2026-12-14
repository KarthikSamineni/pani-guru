import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent.js';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import { MailService } from '../../src/auth/mail.service.js';
import { Clock } from '../../src/common/clock.js';

/** Controllable clock for timer and expiry tests. */
export class FakeClock extends Clock {
  private current = new Date('2026-12-10T00:30:00.000Z'); // 06:00 in Asia/Kolkata

  override now(): Date {
    return new Date(this.current);
  }

  set(iso: string): void {
    this.current = new Date(iso);
  }

  advanceMinutes(minutes: number): void {
    this.current = new Date(this.current.getTime() + minutes * 60_000);
  }
}

/** Captures password-reset links instead of sending email. */
export class CapturingMail {
  readonly sent: Array<{ to: string; url: string }> = [];

  sendPasswordReset(to: string, url: string): Promise<void> {
    this.sent.push({ to, url });
    return Promise.resolve();
  }

  lastTokenFor(email: string): string {
    const hit = [...this.sent].reverse().find((s) => s.to === email);
    if (!hit) throw new Error(`No reset email for ${email}`);
    return new URL(hit.url).searchParams.get('token') ?? '';
  }
}

export interface TestContext {
  app: INestApplication<App>;
  clock: FakeClock;
  mail: CapturingMail;
}

export async function createTestApp(): Promise<TestContext> {
  const clock = new FakeClock();
  const mail = new CapturingMail();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(Clock)
    .useValue(clock)
    .overrideProvider(MailService)
    .useValue(mail)
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  configureApp(app);
  await app.init();
  return { app, clock, mail };
}

let ipCounter = 0;
function randomIp(): string {
  ipCounter++;
  return `10.${Math.floor(Math.random() * 250)}.${Math.floor(ipCounter / 250) % 250}.${ipCounter % 250}`;
}

export interface TestUser {
  agent: TestAgent;
  email: string;
  password: string;
  id: string;
}

/** Registers a fresh user and returns a cookie-carrying agent. */
export async function registerUser(app: INestApplication<App>, name = 'Test User'): Promise<TestUser> {
  // A distinct client IP per user so per-IP auth rate limits don't interfere across tests.
  const agent = request.agent(app.getHttpServer()).set('X-Forwarded-For', randomIp());
  const email = `user-${randomUUID()}@example.com`;
  const password = 'correct-horse-battery';
  const res = await agent.post('/auth/register').send({ name, email, password }).expect(201);
  return { agent, email, password, id: (res.body as { data: { user: { id: string } } }).data.user.id };
}

interface Category {
  id: string;
  name: string;
}

/** First default category of the user (by name, e.g. "Exercise & Fitness"). */
export async function categoryId(user: TestUser, name = 'Exercise & Fitness'): Promise<string> {
  const res = await user.agent.get('/categories').expect(200);
  const cat = (res.body.data as Category[]).find((c) => c.name === name);
  if (!cat) throw new Error(`Category ${name} not found`);
  return cat.id;
}

export interface DayActivity {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  status: string;
  actualSeconds: number;
  recurringActivityId: string | null;
  isModified: boolean;
  timer: { state: string };
}

export async function day(user: TestUser, date: string): Promise<DayActivity[]> {
  const res = await user.agent.get('/daily-activities').query({ date }).expect(200);
  return res.body.data.activities as DayActivity[];
}
