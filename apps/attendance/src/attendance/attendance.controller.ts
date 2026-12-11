import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Roles, CurrentUser } from '@app/common';
import type { JwtPayload } from '@app/common';
import { AttendanceService, ATTENDANCE_MESSAGES } from './attendance.service.js';
import { AttendanceViewDto } from './dto/attendance-view.dto.js';
import { ErrorResponseDto } from '../common/error-response.dto.js';

function errorExample(statusCode: number, error: string, message: string[], path: string) {
  return { statusCode, error, message, path, timestamp: '2026-12-11T02:30:00.000Z' };
}

/**
 * The employee side of attendance. Route order matters: `today` is declared
 * here before any `:id` route can exist, so the literal path wins.
 */
@ApiTags('Attendance')
@ApiBearerAuth('bearer')
@Controller('attendance')
@Roles('EMPLOYEE')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get('today')
  @ApiOperation({
    summary: 'Today card for the signed-in employee',
    description:
      'The work date is the Asia/Jakarta calendar day, computed on the server. No row means state NOT_CHECKED_IN, which is a 200, not a 404. The employee id comes from the token, never from a parameter.',
  })
  @ApiResponse({ status: 200, description: 'Today, with photos when a row exists.', type: AttendanceViewDto })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/attendance/today'),
  })
  @ApiResponse({
    status: 403,
    description: 'The caller is not an employee, or the account has no employee row.',
    type: ErrorResponseDto,
    example: errorExample(403, 'Forbidden', [ATTENDANCE_MESSAGES.notLinked], '/api/attendance/today'),
  })
  today(@CurrentUser() user: JwtPayload): Promise<AttendanceViewDto> {
    return this.attendance.today(user);
  }
}
