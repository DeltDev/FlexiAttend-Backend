import { ApiProperty } from '@nestjs/swagger';
import type { UserRole } from '../../entities/user.entity.js';

export class CreatedUserDto {
  @ApiProperty({ example: '0d1c2b3a-4e5f-4a6b-8c7d-9e0f1a2b3c4d' })
  id!: string;

  @ApiProperty({ example: 'nadia.putri@dexa.co.id' })
  email!: string;

  @ApiProperty({ example: 'EMPLOYEE', enum: ['EMPLOYEE', 'HRD_ADMIN'] })
  role!: UserRole;
}
