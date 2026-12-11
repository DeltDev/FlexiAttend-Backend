import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Matches, Max, Min } from 'class-validator';
import { DATE_ONLY } from '../../attendance/dto/history-range.dto.js';

export const MONITORING_SORTS = ['workDate', 'checkInAt', 'status'] as const;

/** Query surface of GET /api/attendance, the HRD table. */
export class MonitoringFilterDto {
  @ApiPropertyOptional({ example: '2026-12-01', description: 'Defaults to today.' })
  @IsOptional()
  @Matches(DATE_ONLY, { message: 'Tanggal tidak valid, gunakan format YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-11', description: 'Defaults to `from`.' })
  @IsOptional()
  @Matches(DATE_ONLY, { message: 'Tanggal tidak valid, gunakan format YYYY-MM-DD' })
  to?: string;

  @ApiPropertyOptional({ example: '5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01' })
  @IsOptional()
  @IsUUID()
  employeeId?: string;

  @ApiPropertyOptional({ enum: ['PRESENT', 'LATE'], example: 'LATE' })
  @IsOptional()
  @IsIn(['PRESENT', 'LATE'])
  status?: 'PRESENT' | 'LATE';

  @ApiPropertyOptional({ enum: MONITORING_SORTS, default: 'workDate' })
  @IsOptional()
  @IsIn(MONITORING_SORTS)
  sort: (typeof MONITORING_SORTS)[number] = 'workDate';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  order: 'asc' | 'desc' = 'desc';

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

/** Query surface of GET /api/attendance/summary. */
export class DailySummaryQueryDto {
  @ApiPropertyOptional({ example: '2026-12-11', description: 'Defaults to today in Jakarta.' })
  @IsOptional()
  @Matches(DATE_ONLY, { message: 'Tanggal tidak valid, gunakan format YYYY-MM-DD' })
  date?: string;
}
