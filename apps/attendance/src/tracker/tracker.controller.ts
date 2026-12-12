import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles, type JwtPayload } from '@app/common';
import { TrackerService, TRACKER_MESSAGES } from './tracker.service.js';
import { TrackerQueryDto } from './dto/tracker-query.dto.js';
import { ErrorResponseDto } from '../common/error-response.dto.js';

function errorExample(statusCode: number, error: string, message: string[], path: string) {
  return { statusCode, error, message, path, timestamp: '2026-12-11T02:30:00.000Z' };
}

/**
 * A personal read. The employee id comes from the token, so the route cannot
 * be widened by a query parameter, and an HRD token gets 403.
 */
@ApiTags('Tracker')
@ApiBearerAuth('bearer')
@Controller('attendance')
@Roles('EMPLOYEE')
export class TrackerController {
  constructor(private readonly tracker: TrackerService) {}

  @Get('tracker')
  @ApiOperation({
    summary: 'Personal attendance grid and totals for a period',
    description:
      'One cell per calendar day, most recent first, plus the totals the screen shows. Working days are Mon-Fri; there is no holiday calendar. A day before the join date is never expected. Range defaults to the current month and is capped at 366 days.',
  })
  @ApiQuery({ name: 'from', required: false, example: '2026-12-01' })
  @ApiQuery({ name: 'to', required: false, example: '2026-12-31' })
  @ApiResponse({ status: 200, description: 'The period grid and its totals.' })
  @ApiResponse({
    status: 400,
    description: 'Bad date format, inverted range, span over 366 days, or an unknown parameter.',
    type: ErrorResponseDto,
    example: errorExample(400, 'Bad Request', [TRACKER_MESSAGES.invalidRange], '/api/attendance/tracker'),
  })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/attendance/tracker'),
  })
  @ApiResponse({
    status: 403,
    description: 'The caller is an HRD admin.',
    type: ErrorResponseDto,
    example: errorExample(403, 'Forbidden', [TRACKER_MESSAGES.employeeOnly], '/api/attendance/tracker'),
  })
  @ApiResponse({
    status: 404,
    description: 'The account has no employee row.',
    type: ErrorResponseDto,
    example: errorExample(404, 'Not Found', [TRACKER_MESSAGES.noEmployee], '/api/attendance/tracker'),
  })
  get(
    @CurrentUser() user: JwtPayload,
    @Query() query: TrackerQueryDto,
  ) {
    return this.tracker.tracker(user, query);
  }
}
