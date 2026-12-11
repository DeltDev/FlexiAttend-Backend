import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';
import { DATE_ONLY } from './create-employee.dto.js';

/** `from`/`to` for the attendance summary on the employee detail. */
export class SummaryRangeDto {
  @ApiPropertyOptional({ example: '2026-12-01', description: 'Defaults to the first day of this month.' })
  @IsOptional()
  @Matches(DATE_ONLY, { message: 'Tanggal tidak valid, gunakan format YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31', description: 'Defaults to the last day of this month.' })
  @IsOptional()
  @Matches(DATE_ONLY, { message: 'Tanggal tidak valid, gunakan format YYYY-MM-DD' })
  to?: string;
}
