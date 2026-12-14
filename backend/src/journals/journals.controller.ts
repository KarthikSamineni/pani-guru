import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { UserId } from '../common/decorators.js';
import { CreateJournalDto, JournalDateParam, JournalFieldsDto } from './journals.dto.js';
import { JournalsService, type JournalView } from './journals.service.js';

@Controller('journals')
export class JournalsController {
  constructor(private readonly service: JournalsService) {}

  /** Returns the entry, or null when none exists for that date. */
  @Get(':date')
  get(@UserId() userId: string, @Param() p: JournalDateParam): Promise<JournalView | null> {
    return this.service.get(userId, p.date);
  }

  @Post()
  create(@UserId() userId: string, @Body() dto: CreateJournalDto): Promise<JournalView> {
    return this.service.create(userId, dto);
  }

  @Patch(':date')
  update(@UserId() userId: string, @Param() p: JournalDateParam, @Body() dto: JournalFieldsDto): Promise<JournalView> {
    return this.service.update(userId, p.date, dto);
  }
}
