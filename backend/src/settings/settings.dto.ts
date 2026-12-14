import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { IsTimeZone } from '../common/validators.js';
import { DEFAULT_DASHBOARD_DATES, THEMES, TIME_FORMATS } from '../db/schema.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class UpdateSettingsDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 120, { message: 'Name is required (max 120 characters)' })
  name?: string;

  @IsOptional()
  @IsTimeZone()
  timezone?: string;

  @IsOptional()
  @IsIn(TIME_FORMATS)
  timeFormat?: (typeof TIME_FORMATS)[number];

  @IsOptional()
  @IsIn(THEMES)
  theme?: (typeof THEMES)[number];

  @IsOptional()
  @IsIn(DEFAULT_DASHBOARD_DATES)
  defaultDashboardDate?: (typeof DEFAULT_DASHBOARD_DATES)[number];

  @IsOptional()
  @IsBoolean()
  notificationsEnabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(120)
  reminderMinutesBefore?: number;
}
