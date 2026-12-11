import { ApiProperty } from '@nestjs/swagger';
import { CreatedUserDto } from './created-user.dto.js';
import { EmployeeViewDto } from './employee-view.dto.js';

/**
 * The answer of `POST /api/employees`. The temporary password is part of this
 * answer once and is never stored or returned again.
 */
export class EmployeeCreatedDto {
  @ApiProperty({ type: EmployeeViewDto })
  employee!: EmployeeViewDto;

  @ApiProperty({ type: CreatedUserDto })
  user!: CreatedUserDto;

  @ApiProperty({ example: 'tK7#mQ2vXp9R' })
  temporaryPassword!: string;
}
