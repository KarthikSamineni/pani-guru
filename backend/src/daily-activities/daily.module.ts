import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module.js';
import { RecurringModule } from '../recurring-activities/recurring.module.js';
import { ActivityCoreModule } from './activity-core.module.js';
import { DailyController } from './daily.controller.js';
import { DailyService } from './daily.service.js';

@Module({
  imports: [ActivityCoreModule, RecurringModule, CategoriesModule],
  controllers: [DailyController],
  providers: [DailyService],
})
export class DailyActivitiesModule {}
