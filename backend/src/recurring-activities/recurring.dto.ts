import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { IsCalendarDate, IsClockTime } from '../common/validators.js';
import { REPEAT_TYPES, type RepeatType } from '../db/schema.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const emptyToNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value;

export const APPLY_MODES = ['UPCOMING_UNTOUCHED', 'FUTURE_ONLY'] as const;
export type ApplyMode = (typeof APPLY_MODES)[number];

export class CreateRecurringDto {
  @Transform(trim)
  @IsString()
  @Length(1, 120, { message: 'Activity name is required (max 120 characters)' })
  title: string;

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

  @IsUUID('all', { message: 'Choose a category' })
  categoryId: string;

  /** Optional: leave both times empty for an activity without a set time. */
  @IsOptional()
  @Transform(emptyToNull)
  @IsClockTime()
  startTime?: string | null;

  @IsOptional()
  @Transform(emptyToNull)
  @IsClockTime()
  endTime?: string | null;

  @IsIn(REPEAT_TYPES)
  repeatType: RepeatType;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  @ValidateIf((o: CreateRecurringDto) => o.repeatType === 'CUSTOM')
  @ArrayMinSize(1, { message: 'Pick at least one day' })
  repeatDays?: number[];

  @IsOptional()
  @IsCalendarDate()
  activeFrom?: string;

  @IsOptional()
  @Transform(emptyToNull)
  @ValidateIf((_, v) => v !== null)
  @IsCalendarDate()
  activeUntil?: string | null;

  @IsOptional()
  @IsBoolean()
  confirmOverlap?: boolean;
}

export class UpdateRecurringDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 120, { message: 'Activity name is required (max 120 characters)' })
  title?: string;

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
  @IsIn(REPEAT_TYPES)
  repeatType?: RepeatType;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  repeatDays?: number[];

  @IsOptional()
  @IsCalendarDate()
  activeFrom?: string;

  @IsOptional()
  @Transform(emptyToNull)
  @ValidateIf((_, v) => v !== null)
  @IsCalendarDate()
  activeUntil?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  /** How already-generated days are treated. Default: update untouched upcoming days. */
  @IsOptional()
  @IsIn(APPLY_MODES)
  applyTo?: ApplyMode;

  @IsOptional()
  @IsBoolean()
  confirmOverlap?: boolean;
}
