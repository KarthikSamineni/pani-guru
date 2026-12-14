import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { Env } from './config/env.js';

/** HTTP-level setup shared by the server entry, the serverless entry and tests. */
export function configureApp(app: INestApplication): void {
  const express = app as NestExpressApplication;
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  // TLS is terminated by the platform proxy; needed for secure cookies and client IPs.
  express.set('trust proxy', 1);
  express.disable('x-powered-by');
  app.use(cookieParser());
  app.enableCors({
    origin: config
      .get('FRONTEND_URL', { infer: true })
      .split(',')
      .map((o) => o.trim()),
    credentials: true,
  });
}
