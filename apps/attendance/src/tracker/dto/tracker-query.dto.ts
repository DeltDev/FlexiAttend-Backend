import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';
import { DATE_ONLY } from '../../attendance/dto/history-range.dto.js';

/**
 * The range only. There is no employeeId: the employee comes from the token,
 * and the global validation pipe refuses an unknown parameter.
 */
export class TrackerQueryDto {
  @ApiPropertyOptional({ example: '2026-12-01', description: 'Defaults to the first day of this month.' })
  @IsOptional()
  @Matches(DATE_ONLY, { message: 'Format tanggal harus YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31', description: 'Defaults to the last day of this month.' })
  @IsOptional()
  @Matches(DATE_ONLY, { message: 'Format tanggal harus YYYY-MM-DD' })
  to?: string;
}
