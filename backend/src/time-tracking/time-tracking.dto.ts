import { Transform } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

const emptyToNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? (value.trim() === '' ? null : value.trim()) : value;

export class TimeEntryDto {
  @IsInt({ message: 'Enter whole minutes' })
  @Min(1, { message: 'Time must be at least 1 minute' })
  @Max(1440, { message: 'Time cannot exceed 24 hours' })
  minutes: number;

  /** When the work happened (ISO). Defaults to the activity's scheduled start. */
  @IsOptional()
  @IsDateString({ strict: true })
  startedAt?: string;

  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @MaxLength(500)
  note?: string | null;
}

export class UpdateSessionDto {
  @IsOptional()
  @IsInt({ message: 'Enter whole minutes' })
  @Min(0)
  @Max(1440)
  minutes?: number;

  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  @MaxLength(500)
  note?: string | null;
}
