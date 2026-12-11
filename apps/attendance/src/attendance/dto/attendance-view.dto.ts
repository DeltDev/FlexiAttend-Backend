import { ApiProperty } from '@nestjs/swagger';

export type AttendanceState = 'NOT_CHECKED_IN' | 'CHECKED_IN' | 'COMPLETED';

export class PhotoViewDto {
  @ApiProperty({ example: 'CHECK_IN', enum: ['CHECK_IN', 'CHECK_OUT'] })
  kind!: 'CHECK_IN' | 'CHECK_OUT';

  @ApiProperty({ example: '/api/attendance/1f2a.../photos/CHECK_IN' })
  url!: string;

  @ApiProperty({ example: 'image/jpeg' })
  mimeType!: string;

  @ApiProperty({ example: 184320 })
  sizeBytes!: number;
}

export class EmployeeLiteDto {
  @ApiProperty({ example: 'Budi Santoso' })
  fullName!: string;

  @ApiProperty({ example: 'Backend Developer', nullable: true })
  position!: string | null;
}

/**
 * One shape for the today card, the history list and the HRD table.
 * `path` is never part of it: only the photo URL is.
 */
export class AttendanceViewDto {
  @ApiProperty({ example: '7c9e6679-7425-40de-944b-e07fc1f90ae7', nullable: true })
  id!: string | null;

  @ApiProperty({ example: '5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01', nullable: true })
  employeeId!: string | null;

  @ApiProperty({ type: EmployeeLiteDto, nullable: true })
  employee!: EmployeeLiteDto | null;

  @ApiProperty({ example: '2026-12-11' })
  workDate!: string;

  @ApiProperty({ example: '2026-12-11T01:30:00.000Z', nullable: true })
  checkInAt!: string | null;

  @ApiProperty({ example: '2026-12-11T10:02:00.000Z', nullable: true })
  checkOutAt!: string | null;

  @ApiProperty({ example: 512, nullable: true })
  durationMinutes!: number | null;

  @ApiProperty({ example: 'PRESENT', enum: ['PRESENT', 'LATE'], nullable: true })
  status!: 'PRESENT' | 'LATE' | null;

  @ApiProperty({ example: 'WFH dari rumah', nullable: true })
  note!: string | null;

  @ApiProperty({ example: 'CHECKED_IN', enum: ['NOT_CHECKED_IN', 'CHECKED_IN', 'COMPLETED'] })
  state!: AttendanceState;

  @ApiProperty({ type: [PhotoViewDto] })
  photos!: PhotoViewDto[];
}

export class DailySummaryDto {
  @ApiProperty({ example: '2026-12-11' })
  date!: string;

  @ApiProperty({ example: 3 })
  present!: number;

  @ApiProperty({ example: 1 })
  late!: number;

  @ApiProperty({ example: 2 })
  checkedOut!: number;

  @ApiProperty({ example: 5 })
  totalEmployees!: number;

  @ApiProperty({ example: 1, description: 'Never negative: a new joiner stays inside the denominator.' })
  notCheckedIn!: number;
}

export class AttendanceMetaDto {
  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 12 })
  total!: number;

  @ApiProperty({ example: 1 })
  totalPages!: number;
}

export class AttendanceListDto {
  @ApiProperty({ type: [AttendanceViewDto] })
  data!: AttendanceViewDto[];

  @ApiProperty({ type: AttendanceMetaDto })
  meta!: AttendanceMetaDto;
}
