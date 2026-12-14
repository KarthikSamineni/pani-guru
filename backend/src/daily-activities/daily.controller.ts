import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { UserId } from '../common/decorators.js';
import type { DailyActivityView } from './activity-query.service.js';
import { CompleteDto, CreateDailyDto, DayQueryDto, LoadRegularDto, SearchQueryDto, SkipDto, UpdateDailyDto } from './daily.dto.js';
import { DailyService, type DayView } from './daily.service.js';

@Controller('daily-activities')
export class DailyController {
  constructor(private readonly service: DailyService) {}

  @Get()
  getDay(@UserId() userId: string, @Query() q: DayQueryDto): Promise<DayView> {
    return this.service.getDay(userId, q.date);
  }

  @Get('search')
  search(@UserId() userId: string, @Query() q: SearchQueryDto) {
    return this.service.search(userId, q);
  }

  /** Adds missing / restores removed regular activities on a date (today or later). */
  @Post('load-regular')
  @HttpCode(200)
  loadRegular(@UserId() userId: string, @Body() dto: LoadRegularDto): Promise<{ added: number; restored: number }> {
    return this.service.loadRegular(userId, dto.date);
  }

  @Post()
  create(@UserId() userId: string, @Body() dto: CreateDailyDto): Promise<DailyActivityView> {
    return this.service.create(userId, dto);
  }

  @Patch(':id')
  update(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateDailyDto): Promise<DailyActivityView> {
    return this.service.update(userId, id, dto);
  }

  @Delete(':id')
  @HttpCode(200)
  async remove(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<{ ok: true }> {
    await this.service.remove(userId, id);
    return { ok: true };
  }

  @Patch(':id/complete')
  complete(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CompleteDto): Promise<DailyActivityView> {
    return this.service.complete(userId, id, dto);
  }

  @Patch(':id/skip')
  skip(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SkipDto): Promise<DailyActivityView> {
    return this.service.skip(userId, id, dto);
  }

  @Patch(':id/cancel')
  cancel(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<DailyActivityView> {
    return this.service.cancel(userId, id);
  }

  @Patch(':id/reopen')
  reopen(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<DailyActivityView> {
    return this.service.reopen(userId, id);
  }
}
