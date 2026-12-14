import { Body, Controller, Delete, Get, HttpCode, Param, ParseBoolPipe, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { UserId } from '../common/decorators.js';
import { CreateRecurringDto, UpdateRecurringDto } from './recurring.dto.js';
import { RecurringService, type RecurringView } from './recurring.service.js';

@Controller('recurring-activities')
export class RecurringController {
  constructor(private readonly service: RecurringService) {}

  @Get()
  list(
    @UserId() userId: string,
    @Query('includeInactive', new ParseBoolPipe({ optional: true })) includeInactive?: boolean,
  ): Promise<RecurringView[]> {
    return this.service.list(userId, includeInactive ?? false);
  }

  @Post()
  create(@UserId() userId: string, @Body() dto: CreateRecurringDto): Promise<RecurringView> {
    return this.service.create(userId, dto);
  }

  @Get(':id')
  get(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<RecurringView> {
    return this.service.get(userId, id);
  }

  @Patch(':id')
  update(
    @UserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRecurringDto,
  ): Promise<RecurringView> {
    return this.service.update(userId, id, dto);
  }

  /** Deactivates (does not delete) the template; history is kept. */
  /** Permanent delete; only for inactive activities. History stays as one-off days. */
  @Delete(':id/permanent')
  @HttpCode(200)
  async remove(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<{ ok: true }> {
    await this.service.remove(userId, id);
    return { ok: true };
  }

  @Delete(':id')
  @HttpCode(200)
  async deactivate(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string): Promise<{ ok: true }> {
    await this.service.deactivate(userId, id);
    return { ok: true };
  }
}
