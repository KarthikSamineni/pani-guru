import { Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import { RecurringModule } from './recurring-activities/recurring.module.js';
import { SettingsModule } from './settings/settings.module.js';
import { DailyActivitiesModule } from './daily-activities/daily.module.js';
import { TimeTrackingModule } from './time-tracking/time-tracking.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { JournalsModule } from './journals/journals.module.js';
import { CommonModule } from './common/common.module.js';
import { EnvelopeInterceptor } from './common/envelope.interceptor.js';
import { HttpExceptionFilter } from './common/http-exception.filter.js';
import { validateEnv } from './config/env.js';
import { DatabaseModule } from './db/database.module.js';
import { HealthController } from './health/health.controller.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv }),
    DatabaseModule,
    CommonModule,
    UsersModule,
    AuthModule,
    CategoriesModule,
    SettingsModule,
    RecurringModule,
    DailyActivitiesModule,
    TimeTrackingModule,
    ReportsModule,
    JournalsModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: EnvelopeInterceptor },
  ],
})
export class AppModule {}
