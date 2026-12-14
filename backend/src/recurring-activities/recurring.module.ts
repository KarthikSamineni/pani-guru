import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module.js';
import { GenerationService } from './generation.service.js';
import { RecurringController } from './recurring.controller.js';
import { RecurringService } from './recurring.service.js';

@Module({
  imports: [CategoriesModule],
  controllers: [RecurringController],
  providers: [RecurringService, GenerationService],
  exports: [GenerationService],
})
export class RecurringModule {}
