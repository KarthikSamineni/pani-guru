import { Body, Controller, Get, Patch } from '@nestjs/common';
import { UserId } from '../common/decorators.js';
import { UpdateSettingsDto } from './settings.dto.js';
import { SettingsService, type SettingsView } from './settings.service.js';

@Controller('settings')
export class SettingsController {
  constructor(private readonly service: SettingsService) {}

  @Get()
  get(@UserId() userId: string): Promise<SettingsView> {
    return this.service.get(userId);
  }

  @Patch()
  update(@UserId() userId: string, @Body() dto: UpdateSettingsDto): Promise<SettingsView> {
    return this.service.update(userId, dto);
  }
}
