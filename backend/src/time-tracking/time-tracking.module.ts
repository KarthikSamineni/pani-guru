import { Module } from '@nestjs/common';
import { ActivityCoreModule } from '../daily-activities/activity-core.module.js';
import { TimeTrackingController } from './time-tracking.controller.js';
import { TimeTrackingService } from './time-tracking.service.js';

@Module({ imports: [ActivityCoreModule], controllers: [TimeTrackingController], providers: [TimeTrackingService] })
export class TimeTrackingModule {}
