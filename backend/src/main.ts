import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import type { Env } from './config/env.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
configureApp(app);
app.enableShutdownHooks();
await app.init();

const port = app.get<ConfigService<Env, true>>(ConfigService).get('PORT', { infer: true });

// Do not await listen(). Vercel replaces http.Server.listen while importing this file, to
// capture the server, and never reports "listening". Awaiting it would block the import
// forever and every request would time out. init() above is awaited so that listen() is
// reached right away, before Vercel gives up waiting for a server.
app.listen(port, '0.0.0.0').then(
  () => Logger.log(`API listening on port ${port}`, 'Bootstrap'),
  (error: unknown) => {
    Logger.error(error, 'Bootstrap');
    process.exit(1);
  },
);
