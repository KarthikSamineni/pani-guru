import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { UserId } from '../common/decorators.js';
import type { DailyActivityView } from '../daily-activities/activity-query.service.js';
import { TimeEntryDto, UpdateSessionDto } from './time-tracking.dto.js';
import { TimeTrackingService, type ActiveTimer, type SessionView } from './time-tracking.service.js';

@Controller()
export class TimeTrackingController {
  constructor(private readonly service: TimeTrackingService) {}

  @Post('daily-activities/:id/timer/start')
  @HttpCode(200)
  start(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<DailyActivityView> {
    return this.service.start(userId, id);
  }

  @Post('daily-activities/:id/timer/pause')
  @HttpCode(200)
  pause(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<DailyActivityView> {
    return this.service.pause(userId, id);
  }

  @Post('daily-activities/:id/timer/resume')
  @HttpCode(200)
  resume(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<DailyActivityView> {
    return this.service.resume(userId, id);
  }

  @Post('daily-activities/:id/timer/stop')
  @HttpCode(200)
  stop(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<DailyActivityView> {
    return this.service.stop(userId, id);
  }

  @Post('daily-activities/:id/time-entry')
  addManual(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: TimeEntryDto): Promise<DailyActivityView> {
    return this.service.addManual(userId, id, dto);
  }

  @Get('daily-activities/:id/time-sessions')
  list(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<SessionView[]> {
    return this.service.list(userId, id);
  }

  @Patch('time-sessions/:id')
  updateSession(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateSessionDto): Promise<SessionView> {
    return this.service.updateSession(userId, id, dto);
  }

  @Delete('time-sessions/:id')
  @HttpCode(200)
  async deleteSession(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<{ ok: true }> {
    await this.service.deleteSession(userId, id);
    return { ok: true };
  }

  @Get('time-tracking/active')
  active(@UserId() userId: string): Promise<ActiveTimer> {
    return this.service.active(userId);
  }
}
