import { Injectable } from '@nestjs/common';
import { Clock } from '../common/clock.js';
import { todayIn } from '../common/dates.js';
import { UsersService } from './users.service.js';

export interface UserTime {
  timezone: string;
  now: Date;
  today: string;
}

/** "Now" and "today" from the user's point of view (their configured timezone). */
@Injectable()
export class UserTimeService {
  constructor(
    private readonly users: UsersService,
    private readonly clock: Clock,
  ) {}

  async of(userId: string): Promise<UserTime> {
    const timezone = await this.users.timezoneOf(userId);
    const now = this.clock.now();
    return { timezone, now, today: todayIn(timezone, now) };
  }
}
