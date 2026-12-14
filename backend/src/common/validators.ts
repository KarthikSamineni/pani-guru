import { registerDecorator, type ValidationOptions } from 'class-validator';
import { isValidDate, isValidTime, isValidTimeZone } from './dates.js';

function simple(name: string, test: (v: string) => boolean, message: string) {
  return (options?: ValidationOptions) =>
    (object: object, propertyName: string) =>
      registerDecorator({
        name,
        target: object.constructor,
        propertyName,
        options: { message: `${propertyName} ${message}`, ...options },
        validator: { validate: (v: unknown) => typeof v === 'string' && test(v) },
      });
}

/** 'YYYY-MM-DD' and a real calendar date. */
export const IsCalendarDate = simple('isCalendarDate', isValidDate, 'must be a date (YYYY-MM-DD)');
/** 'HH:MM' 24-hour. */
export const IsClockTime = simple('isClockTime', (v) => isValidTime(v) && v.length === 5, 'must be a time (HH:MM)');
/** IANA timezone such as 'Asia/Kolkata'. */
export const IsTimeZone = simple('isTimeZone', isValidTimeZone, 'must be a valid timezone');
