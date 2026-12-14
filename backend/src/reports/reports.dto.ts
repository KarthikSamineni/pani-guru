import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { IsCalendarDate } from '../common/validators.js';

export class DailyReportQuery {
  @IsCalendarDate()
  date: string;
}

export class RangeReportQuery {
  @IsCalendarDate()
  startDate: string;

  @IsCalendarDate()
  endDate: string;
}

export class MonthlyReportQuery {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month: number;

  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year: number;
}

export class ExportQuery {
  @IsIn(['csv'])
  type: 'csv';

  @IsIn(['daily', 'weekly', 'monthly', 'range'])
  period: 'daily' | 'weekly' | 'monthly' | 'range';

  @IsOptional()
  @IsCalendarDate()
  date?: string;

  @IsOptional()
  @IsCalendarDate()
  startDate?: string;

  @IsOptional()
  @IsCalendarDate()
  endDate?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year?: number;
}
