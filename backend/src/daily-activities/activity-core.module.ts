import { Module } from '@nestjs/common';
import { ActivityQueryService } from './activity-query.service.js';
import { SessionsRepository } from './sessions.repository.js';

/** Shared building blocks for daily activities, time tracking and reports. */
@Module({ providers: [ActivityQueryService, SessionsRepository], exports: [ActivityQueryService, SessionsRepository] })
export class ActivityCoreModule {}
