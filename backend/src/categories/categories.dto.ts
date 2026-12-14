import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, Length, Matches } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const HEX = /^#[0-9A-Fa-f]{6}$/;

export class CreateCategoryDto {
  @Transform(trim)
  @IsString()
  @Length(1, 60, { message: 'Category name is required (max 60 characters)' })
  name: string;

  @Matches(HEX, { message: 'Colour must be a hex value like #2563EB' })
  color: string;
}

export class UpdateCategoryDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 60, { message: 'Category name is required (max 60 characters)' })
  name?: string;

  @IsOptional()
  @Matches(HEX, { message: 'Colour must be a hex value like #2563EB' })
  color?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
