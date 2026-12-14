import { Injectable } from '@nestjs/common';

/**
 * Source of "now" for all server-side timestamps (timers, completion times,
 * token expiry). Injected so tests can control time.
 */
@Injectable()
export class Clock {
  now(): Date {
    return new Date();
  }
}
