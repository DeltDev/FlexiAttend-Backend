import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';


export const EMPLOYEE_SORTS = ['fullName', 'email', 'joinedAt', 'createdAt'] as const;
export type EmployeeSort = (typeof EMPLOYEE_SORTS)[number];

export const EMPLOYMENT_STATUSES = ['ACTIVE', 'INACTIVE'] as const;


export class EmployeeQueryDto {
  @ApiPropertyOptional({
    description: 'Case-insensitive match on full name OR e-mail.',
    example: 'budi',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({
    description: 'Filter by position. An unknown id returns an empty list.',
    example: 'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
  })
  @IsOptional()
  @IsUUID()
  positionId?: string;

  @ApiPropertyOptional({ enum: EMPLOYMENT_STATUSES, example: 'ACTIVE' })
  @IsOptional()
  @IsIn(EMPLOYMENT_STATUSES)
  status?: 'ACTIVE' | 'INACTIVE';

  @ApiPropertyOptional({ enum: EMPLOYEE_SORTS, default: 'fullName' })
  @IsOptional()
  @IsIn(EMPLOYEE_SORTS)
  sort: EmployeeSort = 'fullName';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'asc' })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  order: 'asc' | 'desc' = 'asc';

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({
    default: 20,
    minimum: 1,
    maximum: 100,
    description: 'Capped at 100 on the server (D1).',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
