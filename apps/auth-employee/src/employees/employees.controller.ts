import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '@app/common';
import { EmployeesService } from './employees.service.js';
import { EmployeeQueryDto } from './dto/employee-query.dto.js';
import { EmployeeListResponseDto } from './dto/employee-list-response.dto.js';
import { CreateEmployeeDto, EMPLOYEE_MESSAGES } from './dto/create-employee.dto.js';
import { EmployeeCreatedDto } from './dto/employee-created.dto.js';
import { ErrorResponseDto } from '../auth/dto/login-response.dto.js';
import { UpdateEmployeeDto } from './dto/update-employee.dto.js';
import { EmployeeDetailDto } from './dto/employee-detail.dto.js';
import { SummaryRangeDto } from './dto/summary-range.dto.js';


function errorExample(statusCode: number, error: string, message: string[], path: string) {
  return { statusCode, error, message, path, timestamp: '2026-12-11T02:30:00.000Z' };
}

@ApiTags('Employees')
@ApiBearerAuth('bearer')
@Controller('employees')
@Roles('HRD_ADMIN')
export class EmployeesController {
  constructor(private readonly employees: EmployeesService) {}

  @Get()
  @ApiOperation({
    summary: 'List employees with search, filter, sort and paging',
    description:
      'All filtering, sorting and paging run in Oracle. `search` matches the full name or the e-mail, case-insensitively. `limit` is capped at 100. An unknown `positionId` returns an empty list, not an error.',
  })
  @ApiResponse({ status: 200, description: 'One page of employees.', type: EmployeeListResponseDto })
  @ApiResponse({
    status: 400,
    description: 'A query parameter is outside the accepted surface (unknown field, bad sort column).',
    type: ErrorResponseDto,
    example: errorExample(400, 'Bad Request', ['limit must not be greater than 100'], '/api/employees'),
  })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/employees'),
  })
  @ApiResponse({
    status: 403,
    description: 'The caller is not an HRD admin.',
    type: ErrorResponseDto,
    example: errorExample(403, 'Forbidden', ['Anda tidak memiliki akses untuk aksi ini'], '/api/employees'),
  })
  list(@Query() query: EmployeeQueryDto): Promise<EmployeeListResponseDto> {
    return this.employees.list(query);
  }

  @Post()
  @ApiOperation({
    summary: 'Create an employee and the linked login account',
    description:
      'One transaction writes USERS and EMPLOYEES. The server generates a 12-character temporary password and returns it once in this response; it is never stored in clear text. A duplicate e-mail is refused with 400.',
  })
  @ApiBody({ type: CreateEmployeeDto })
  @ApiResponse({ status: 201, description: 'Created employee, account and temporary password.', type: EmployeeCreatedDto })
  @ApiResponse({
    status: 400,
    description: 'Validation failed, the position does not exist, or the e-mail is already registered.',
    type: ErrorResponseDto,
    example: errorExample(400, 'Bad Request', [EMPLOYEE_MESSAGES.positionMissing], '/api/employees'),
  })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/employees'),
  })
  @ApiResponse({
    status: 403,
    description: 'The caller is not an HRD admin.',
    type: ErrorResponseDto,
    example: errorExample(403, 'Forbidden', ['Anda tidak memiliki akses untuk aksi ini'], '/api/employees'),
  })
  create(@Body() dto: CreateEmployeeDto): Promise<EmployeeCreatedDto> {
    return this.employees.create(dto);
  }


  @Get(':id')
  @ApiOperation({
    summary: 'Employee detail with the attendance summary',
    description:
      'Defaults to the current month. `from`/`to` are Jakarta dates, `from <= to`, span at most 366 days. The summary is a read-only aggregate over ATTENDANCES.',
  })
  @ApiParam({ name: 'id', example: '5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01' })
  @ApiResponse({ status: 200, description: 'The employee and the summary for the range.', type: EmployeeDetailDto })
  @ApiResponse({
    status: 400,
    description: 'Invalid range, or an id that is not a UUID.',
    type: ErrorResponseDto,
    example: errorExample(400, 'Bad Request', [EMPLOYEE_MESSAGES.invalidRange], '/api/employees/5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01'),
  })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/employees/5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01'),
  })
  @ApiResponse({
    status: 403,
    description: 'The caller is not an HRD admin.',
    type: ErrorResponseDto,
    example: errorExample(403, 'Forbidden', ['Anda tidak memiliki akses untuk aksi ini'], '/api/employees/5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01'),
  })
  @ApiResponse({
    status: 404,
    description: 'No employee with that id.',
    type: ErrorResponseDto,
    example: errorExample(404, 'Not Found', [EMPLOYEE_MESSAGES.notFound], '/api/employees/5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01'),
  })
  detail(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() range: SummaryRangeDto,
  ): Promise<EmployeeDetailDto> {
    return this.employees.findOne(id, range.from, range.to);
  }

  @Put(':id')
  @ApiOperation({
    summary: 'Update employee master data',
    description:
      'Every field is optional. An e-mail change or a status change also writes the linked USERS row, in the same transaction.',
  })
  @ApiParam({ name: 'id', example: '5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01' })
  @ApiBody({ type: UpdateEmployeeDto })
  @ApiResponse({ status: 200, description: 'The updated employee (same shape as GET /:id).', type: EmployeeDetailDto })
  @ApiResponse({
    status: 400,
    description: 'Validation failed, the position does not exist, or the e-mail is already taken.',
    type: ErrorResponseDto,
    example: errorExample(400, 'Bad Request', [EMPLOYEE_MESSAGES.emailTaken], '/api/employees/5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01'),
  })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/employees/5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01'),
  })
  @ApiResponse({
    status: 403,
    description: 'The caller is not an HRD admin.',
    type: ErrorResponseDto,
    example: errorExample(403, 'Forbidden', ['Anda tidak memiliki akses untuk aksi ini'], '/api/employees/5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01'),
  })
  @ApiResponse({
    status: 404,
    description: 'No employee with that id.',
    type: ErrorResponseDto,
    example: errorExample(404, 'Not Found', [EMPLOYEE_MESSAGES.notFound], '/api/employees/5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01'),
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEmployeeDto,
  ): Promise<EmployeeDetailDto> {
    return this.employees.update(id, dto);
  }


  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Deactivate an employee',
    description:
      'Soft delete: EMPLOYEES.employmentStatus becomes INACTIVE and USERS.isActive becomes 0, so the account cannot log in but the history survives. There is no hard delete.',
  })
  @ApiParam({ name: 'id', example: '5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01' })
  @ApiResponse({ status: 204, description: 'Deactivated; empty body.' })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/employees/5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01'),
  })
  @ApiResponse({
    status: 403,
    description: 'The caller is not an HRD admin.',
    type: ErrorResponseDto,
    example: errorExample(403, 'Forbidden', ['Anda tidak memiliki akses untuk aksi ini'], '/api/employees/5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01'),
  })
  @ApiResponse({
    status: 404,
    description: 'No employee with that id.',
    type: ErrorResponseDto,
    example: errorExample(404, 'Not Found', [EMPLOYEE_MESSAGES.notFound], '/api/employees/5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01'),
  })
  deactivate(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.employees.deactivate(id);
  }

}
