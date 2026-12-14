import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { InjectDb } from '../db/database.module.js';
import { users, userSettings, type UserSettings } from '../db/schema.js';
import { UsersService } from '../users/users.service.js';
import type { UpdateSettingsDto } from './settings.dto.js';

export interface SettingsView {
  name: string;
  email: string;
  timezone: string;
  timeFormat: string;
  theme: string;
  defaultDashboardDate: string;
  notificationsEnabled: boolean;
  reminderMinutesBefore: number;
}

@Injectable()
export class SettingsService {
  constructor(
    @InjectDb() private readonly db: Database,
    private readonly usersService: UsersService,
  ) {}

  async get(userId: string): Promise<SettingsView> {
    const [settings, user] = await Promise.all([this.usersService.getSettings(userId), this.usersService.findById(userId)]);
    return this.view(settings, user?.name ?? '', user?.email ?? '');
  }

  async update(userId: string, dto: UpdateSettingsDto): Promise<SettingsView> {
    const { name, ...settingsPatch } = dto;
    await this.usersService.getSettings(userId); // ensure the row exists
    await this.db.transaction(async (tx) => {
      if (Object.keys(settingsPatch).length > 0) {
        await tx.update(userSettings).set(settingsPatch).where(eq(userSettings.userId, userId));
      }
      const userPatch = { ...(name ? { name } : {}), ...(dto.timezone ? { timezone: dto.timezone } : {}) };
      if (Object.keys(userPatch).length > 0) {
        await tx.update(users).set(userPatch).where(eq(users.id, userId));
      }
    });
    return this.get(userId);
  }

  private view(s: UserSettings, name: string, email: string): SettingsView {
    return {
      name,
      email,
      timezone: s.timezone,
      timeFormat: s.timeFormat,
      theme: s.theme,
      defaultDashboardDate: s.defaultDashboardDate,
      notificationsEnabled: s.notificationsEnabled,
      reminderMinutesBefore: s.reminderMinutesBefore,
    };
  }
}
