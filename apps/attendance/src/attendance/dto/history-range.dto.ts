import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

export const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Query surface of GET /attendance/me. */
export class HistoryRangeDto {
  @ApiPropertyOptional({
    example: '2026-12-01',
    description: 'Defaults to the first day of this month.',
  })
  @IsOptional()
  @Matches(DATE_ONLY, { message: 'Tanggal tidak valid, gunakan format YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({
    example: '2026-12-31',
    description: 'Defaults to the last day of this month.',
  })
  @IsOptional()
  @Matches(DATE_ONLY, { message: 'Tanggal tidak valid, gunakan format YYYY-MM-DD' })
  to?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
