import { ApiProperty } from '@nestjs/swagger';
import type { UserRole } from '../../entities/user.entity.js';

export class MePositionDto {
  @ApiProperty({ example: 'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d' })
  id!: string;

  @ApiProperty({ example: 'ENG' })
  code!: string;

  @ApiProperty({ example: 'Engineering' })
  name!: string;
}

export class MeEmployeeDto {
  @ApiProperty({ example: '5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01' })
  id!: string;

  @ApiProperty({ example: 'Budi Santoso' })
  fullName!: string;

  @ApiProperty({ type: MePositionDto, nullable: true })
  position!: MePositionDto | null;

  @ApiProperty({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE'] })
  employmentStatus!: 'ACTIVE' | 'INACTIVE';

  @ApiProperty({ example: '081234567890', nullable: true })
  phone!: string | null;

  @ApiProperty({ example: '2024-03-01', description: 'Jakarta calendar date.' })
  joinedAt!: string;
}

/** GET /auth/me body: one request renders the whole shell (US-2.3). */
export class MeResponseDto {
  @ApiProperty({ example: '8f14e45f-ceea-467a-9c05-4f0f0f1a2b3c' })
  id!: string;

  @ApiProperty({ example: 'budi@dexa.co.id' })
  email!: string;

  @ApiProperty({ example: 'EMPLOYEE', enum: ['EMPLOYEE', 'HRD_ADMIN'] })
  role!: UserRole;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({
    type: MeEmployeeDto,
    nullable: true,
    description: 'null for an HRD_ADMIN without an employee record, not a 404.',
  })
  employee!: MeEmployeeDto | null;

  @ApiProperty({ example: '2024-02-28T02:10:00.000Z' })
  createdAt!: string;
}
