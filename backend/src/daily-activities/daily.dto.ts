import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min } from 'class-validator';
import { IsCalendarDate, IsClockTime } from '../common/validators.js';
import { ACTIVITY_STATUSES, type ActivityStatus } from '../db/schema.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const emptyToNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value;

export class DayQueryDto {
  @IsCalendarDate()
  date: string;
}

export class CreateDailyDto {
  @Transform(trim)
  @IsString()
  @Length(1, 120, { message: 'Activity name is required (max 120 characters)' })
  title: string;

  @IsUUID('all', { message: 'Choose a category' })
  categoryId: string;

  @IsCalendarDate()
  activityDate: string;

  /** Optional: leave both times empty for an activity without a set time. */
  @IsOptional()
  @Transform(emptyToNull)
  @IsClockTime()
  startTime?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @IsClockTime()
  endTime?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @MaxLength(5000)
  notes?: string | null;

  @IsOptional()
  @IsBoolean()
  confirmOverlap?: boolean;
}

export class LoadRegularDto {
  @IsCalendarDate()
  date: string;
}

export class UpdateDailyDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 120, { message: 'Activity name is required (max 120 characters)' })
  title?: string;

  @IsOptional()
  @IsUUID('all', { message: 'Choose a category' })
  categoryId?: string;

  /** `null` clears the time (both must be null); omit to keep the current time. */
  @IsOptional()
  @Transform(emptyToNull)
  @IsClockTime()
  startTime?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @IsClockTime()
  endTime?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @MaxLength(5000)
  notes?: string | null;

  @IsOptional()
  @IsBoolean()
  confirmOverlap?: boolean;
}

export class CompleteDto {
  /** Optional correction of total actual time (minutes). Recorded as a manual adjustment. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1440)
  actualMinutes?: number;
}

export class SkipDto {
  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @MaxLength(500)
  reason?: string | null;
}

export class SearchQueryDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsIn(ACTIVITY_STATUSES)
  status?: ActivityStatus;

  @IsOptional()
  @IsCalendarDate()
  from?: string;

  @IsOptional()
  @IsCalendarDate()
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}
