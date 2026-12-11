import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { EMPLOYMENT_STATUSES } from './employee-query.dto.js';

export const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
export const PHONE = /^[0-9+\-\s]{6,20}$/;

export const EMPLOYEE_MESSAGES = {
  emailTaken: 'Email sudah terdaftar',
  positionMissing: 'Posisi tidak ditemukan',
  notFound: 'Karyawan tidak ditemukan',
  invalidDate: 'Tanggal tidak valid, gunakan format YYYY-MM-DD',
  invalidRange: 'Rentang tanggal tidak valid',
  rangeTooLong: 'Rentang tanggal maksimal 366 hari',
} as const;


export class CreateEmployeeDto {
  @ApiProperty({ example: 'Nadia Putri', minLength: 2, maxLength: 120 })
  @IsString()
  @Length(2, 120)
  fullName!: string;

  @ApiProperty({ example: 'nadia.putri@dexa.co.id', maxLength: 150 })
  @IsEmail()
  @MaxLength(150)
  email!: string;

  @ApiProperty({
    description: 'One of GET /api/positions.',
    example: 'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
  })
  @IsUUID()
  positionId!: string;

  @ApiPropertyOptional({ example: '2026-01-06', description: 'Defaults to today.' })
  @IsOptional()
  @Matches(DATE_ONLY, { message: EMPLOYEE_MESSAGES.invalidDate })
  joinedAt?: string;

  @ApiPropertyOptional({ example: '081234567890', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(PHONE, { message: 'Nomor telepon tidak valid' })
  phone?: string;

  @ApiPropertyOptional({ enum: EMPLOYMENT_STATUSES, default: 'ACTIVE' })
  @IsOptional()
  @IsIn(EMPLOYMENT_STATUSES)
  employmentStatus?: 'ACTIVE' | 'INACTIVE';
}
