import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '@app/common';
import { MonitoringService } from './monitoring.service.js';
import { DailySummaryQueryDto, MonitoringFilterDto } from './dto/monitoring-filter.dto.js';
import {
  AttendanceListDto,
  AttendanceViewDto,
  DailySummaryDto,
} from '../attendance/dto/attendance-view.dto.js';
import { ErrorResponseDto } from '../common/error-response.dto.js';

function errorExample(statusCode: number, error: string, message: string[], path: string) {
  return { statusCode, error, message, path, timestamp: '2026-12-11T02:30:00.000Z' };
}

/**
 * HRD read-only monitoring. `summary` is declared before `:id`, or the literal
 * path would be read as an id. There is no POST, PUT or DELETE here: a write
 * verb has no route, and an employee token gets 403 from the roles guard.
 */
@ApiTags('Monitoring')
@ApiBearerAuth('bearer')
@Controller('attendance')
@Roles('HRD_ADMIN')
export class MonitoringController {
  constructor(private readonly monitoring: MonitoringService) {}

  @Get()
  @ApiOperation({
    summary: 'Attendance table filtered by date, employee and status',
    description:
      'Filters on WORKDATE in the Jakarta calendar. Default range is today. Page size is capped at 100. Rows carry the employee name and position, so the table needs no second request.',
  })
  @ApiResponse({ status: 200, description: 'One page of attendance rows.', type: AttendanceListDto })
  @ApiResponse({
    status: 400,
    description: 'Invalid date, inverted range, span over 366 days, or a bad parameter.',
    type: ErrorResponseDto,
    example: errorExample(400, 'Bad Request', ['Rentang tanggal tidak valid'], '/api/attendance'),
  })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/attendance'),
  })
  @ApiResponse({
    status: 403,
    description: 'The caller is not an HRD admin.',
    type: ErrorResponseDto,
    example: errorExample(403, 'Forbidden', ['Anda tidak memiliki akses untuk aksi ini'], '/api/attendance'),
  })
  list(@Query() query: MonitoringFilterDto): Promise<AttendanceListDto> {
    return this.monitoring.list(query);
  }

  @Get('summary')
  @ApiOperation({
    summary: 'Daily summary: present, late, not checked in',
    description:
      'One aggregate for one Jakarta day. ACTIVE employees only in the denominator; notCheckedIn never goes below zero. The numbers must equal the rows returned by GET /api/attendance?from=d&to=d.',
  })
  @ApiResponse({ status: 200, description: 'The day totals.', type: DailySummaryDto })
  @ApiResponse({
    status: 400,
    description: 'The date is not YYYY-MM-DD.',
    type: ErrorResponseDto,
    example: errorExample(400, 'Bad Request', ['Tanggal tidak valid, gunakan format YYYY-MM-DD'], '/api/attendance/summary'),
  })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/attendance/summary'),
  })
  @ApiResponse({
    status: 403,
    description: 'The caller is not an HRD admin.',
    type: ErrorResponseDto,
    example: errorExample(403, 'Forbidden', ['Anda tidak memiliki akses untuk aksi ini'], '/api/attendance/summary'),
  })
  summary(@Query() query: DailySummaryQueryDto): Promise<DailySummaryDto> {
    return this.monitoring.summary(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Attendance detail with photo proof',
    description: 'The same shape as a table row, plus both photo URLs.',
  })
  @ApiParam({ name: 'id', example: '7c9e6679-7425-40de-944b-e07fc1f90ae7' })
  @ApiResponse({ status: 200, description: 'One attendance row.', type: AttendanceViewDto })
  @ApiResponse({
    status: 400,
    description: 'The id is not a UUID.',
    type: ErrorResponseDto,
    example: errorExample(400, 'Bad Request', ['Validation failed (uuid is expected)'], '/api/attendance/7c9e6679-7425-40de-944b-e07fc1f90ae7'),
  })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/attendance/7c9e6679-7425-40de-944b-e07fc1f90ae7'),
  })
  @ApiResponse({
    status: 403,
    description: 'The caller is not an HRD admin.',
    type: ErrorResponseDto,
    example: errorExample(403, 'Forbidden', ['Anda tidak memiliki akses untuk aksi ini'], '/api/attendance/7c9e6679-7425-40de-944b-e07fc1f90ae7'),
  })
  @ApiResponse({
    status: 404,
    description: 'No attendance with that id.',
    type: ErrorResponseDto,
    example: errorExample(404, 'Not Found', ['Data absensi tidak ditemukan'], '/api/attendance/7c9e6679-7425-40de-944b-e07fc1f90ae7'),
  })
  detail(@Param('id', ParseUUIDPipe) id: string): Promise<AttendanceViewDto> {
    return this.monitoring.detail(id);
  }
}
