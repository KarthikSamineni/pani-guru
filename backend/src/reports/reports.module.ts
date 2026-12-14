import { Module } from '@nestjs/common';
import { ActivityCoreModule } from '../daily-activities/activity-core.module.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';

@Module({ imports: [ActivityCoreModule], controllers: [ReportsController], providers: [ReportsService] })
export class ReportsModule {}
