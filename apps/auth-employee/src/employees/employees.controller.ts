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
import { ErrorResponseDto } from '../auth/dto/login-response.dto.js';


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
    summary: 'List employees with search, filter, sort and paging (US-3.1)',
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


}
