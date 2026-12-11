import { ApiProperty } from "@nestjs/swagger";
import { EmployeePositionDto } from "./employee-position.dto.js";

export class EmployeeViewDto {
  @ApiProperty({ example: '5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01' })
  id!: string;

  @ApiProperty({ example: 'budi@dexa.co.id' })
  email!: string;

  @ApiProperty({ example: 'Budi Santoso' })
  fullName!: string;

  @ApiProperty({ type: EmployeePositionDto, nullable: true })
  position!: EmployeePositionDto | null;

  @ApiProperty({ example: '081234567890', nullable: true })
  phone!: string | null;

  @ApiProperty({ example: '2024-03-01' })
  joinedAt!: string;

  @ApiProperty({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE'] })
  employmentStatus!: 'ACTIVE' | 'INACTIVE';

  @ApiProperty({ example: true, description: 'Reflects the login account active flag.' })
  isActive!: boolean;

  @ApiProperty({ example: '2024-03-01T02:10:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2024-03-01T02:10:00.000Z' })
  updatedAt!: string;
}