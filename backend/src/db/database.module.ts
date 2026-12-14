import {
  Global,
  Inject,
  Injectable,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createDb, type Database, type DbHandle } from './client.js';
import type { Env } from '../config/env.js';

export const DB_HANDLE = Symbol('DB_HANDLE');
export const DB = Symbol('DB');

/** Inject the Drizzle database: `constructor(@InjectDb() private readonly db: Database)`. */
export const InjectDb = () => Inject(DB);

@Injectable()
class DatabaseShutdown implements OnApplicationShutdown {
  constructor(@Inject(DB_HANDLE) private readonly handle: DbHandle) {}

  async onApplicationShutdown(): Promise<void> {
    await this.handle.close();
  }
}

@Global()
@Module({
  providers: [
    {
      provide: DB_HANDLE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): DbHandle =>
        createDb(config.get('DATABASE_URL', { infer: true })),
    },
    {
      provide: DB,
      inject: [DB_HANDLE],
      useFactory: (handle: DbHandle): Database => handle.db,
    },
    DatabaseShutdown,
  ],
  exports: [DB],
})
export class DatabaseModule {}
