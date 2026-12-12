import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { Roles, CurrentUser } from '@app/common';
import type { JwtPayload } from '@app/common';
import { MAX_UPLOAD_BYTES, type UploadFile } from '../storage/photo-validation.js';
import { AttendanceService, ATTENDANCE_MESSAGES } from './attendance.service.js';
import { AttendanceListDto, AttendanceViewDto } from './dto/attendance-view.dto.js';
import { CheckInDto } from './dto/check-in.dto.js';
import { HistoryRangeDto } from './dto/history-range.dto.js';
import { ErrorResponseDto } from '../common/error-response.dto.js';

function errorExample(statusCode: number, error: string, message: string[], path: string) {
  return { statusCode, error, message, path, timestamp: '2026-12-11T02:30:00.000Z' };
}

const MAX_UPLOAD_MB = Math.round((MAX_UPLOAD_BYTES / (1024 * 1024)) * 10) / 10;

const uploadLimits = {
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
};

const photoBody = {
  description: 'Multipart form: the photo file, plus an optional note.',
  schema: {
    type: 'object',
    properties: {
      photo: {
        type: 'string',
        format: 'binary',
        description: `JPEG or PNG photo, at most ${MAX_UPLOAD_MB} MB.`,
      },
      note: { type: 'string', maxLength: 255, example: 'WFH dari rumah' },
    },
    required: ['photo'],
  },
};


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

  @Get('me')
  @ApiOperation({
    summary: 'My attendance history with photo previews',
    description:
      'Scoped by the token: there is no employeeId parameter on this route. Defaults to the current month, newest first, 20 rows per page (max 100).',
  })
  @ApiResponse({
    status: 200,
    description: 'One page of the caller history.',
    type: AttendanceListDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid date format, inverted range, or a span over 366 days.',
    type: ErrorResponseDto,
    example: errorExample(400, 'Bad Request', [ATTENDANCE_MESSAGES.invalidRange], '/api/attendance/me'),
  })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/attendance/me'),
  })
  @ApiResponse({
    status: 403,
    description: 'The caller is not an employee, or the account has no employee row.',
    type: ErrorResponseDto,
    example: errorExample(403, 'Forbidden', [ATTENDANCE_MESSAGES.notLinked], '/api/attendance/me'),
  })
  me(
    @CurrentUser() user: JwtPayload,
    @Query() query: HistoryRangeDto,
  ): Promise<AttendanceListDto> {
    return this.attendance.myHistory(user, query);
  }

  @Post('check-in')
  @HttpCode(201)
  @UseInterceptors(FileInterceptor('photo', uploadLimits))
  @ApiConsumes('multipart/form-data')
  @ApiBody(photoBody)
  @ApiOperation({
    summary: 'Check in with a photo',
    description:
      'The photo is required and checked three ways: declared type, magic bytes, size. Check-in opens at 08:00 and closes at 09:00 Asia/Jakarta (CHECK_IN_OPEN, WORK_START); outside that window the answer is 409 and nothing is stored. The status is PRESENT. A second check-in on the same work date is 409.',
  })
  @ApiResponse({ status: 201, description: 'The new attendance row.', type: AttendanceViewDto })
  @ApiResponse({
    status: 400,
    description: 'Missing photo, wrong format, file content mismatch, too large, or bad note.',
    type: ErrorResponseDto,
    example: errorExample(400, 'Bad Request', ['Foto bukti wajib diunggah'], '/api/attendance/check-in'),
  })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/attendance/check-in'),
  })
  @ApiResponse({
    status: 403,
    description: 'The caller is not an employee, or the account has no employee row.',
    type: ErrorResponseDto,
    example: errorExample(403, 'Forbidden', [ATTENDANCE_MESSAGES.notLinked], '/api/attendance/check-in'),
  })
  @ApiResponse({
    status: 409,
    description:
      'Outside the 08:00-09:00 Jakarta window (CHECK_IN_OPEN, WORK_START) or already checked in today.',
    type: ErrorResponseDto,
    example: errorExample(
      409,
      'Conflict',
      [ATTENDANCE_MESSAGES.beforeCheckIn],
      '/api/attendance/check-in',
    ),
  })
  checkIn(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: UploadFile | undefined,
    @Body() dto: CheckInDto,
  ): Promise<AttendanceViewDto> {
    return this.attendance.checkIn(user, file, dto.note);
  }



  @Post('check-out')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('photo', uploadLimits))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        photo: { type: 'string', format: 'binary', description: 'Optional JPEG or PNG, max 5 MB.' },
      },
    },
  })
  @ApiOperation({
    summary: 'Check out with an optional second photo',
    description:
      'Sets checkOutAt and durationMinutes with one conditional UPDATE, so two open tabs cannot both win. Without a check-in today the answer is 409, not 404. Check-out opens at 17:00 Asia/Jakarta (WORK_END); earlier attempts get 409.',
  })
  @ApiResponse({ status: 200, description: 'The completed attendance row.', type: AttendanceViewDto })
  @ApiResponse({
    status: 400,
    description: 'The second photo is present but not a valid image.',
    type: ErrorResponseDto,
    example: errorExample(400, 'Bad Request', ['Format foto harus JPEG atau PNG'], '/api/attendance/check-out'),
  })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/attendance/check-out'),
  })
  @ApiResponse({
    status: 403,
    description: 'The caller is not an employee, or the account has no employee row.',
    type: ErrorResponseDto,
    example: errorExample(403, 'Forbidden', [ATTENDANCE_MESSAGES.notLinked], '/api/attendance/check-out'),
  })
  @ApiResponse({
    status: 409,
    description: 'No check-in today, already checked out, or before the check-out opening time.',
    type: ErrorResponseDto,
    examples: {
      notCheckedIn: {
        summary: 'Never checked in',
        value: errorExample(409, 'Conflict', [ATTENDANCE_MESSAGES.notCheckedIn], '/api/attendance/check-out'),
      },
      alreadyCheckedOut: {
        summary: 'Already checked out',
        value: errorExample(
          409,
          'Conflict',
          [ATTENDANCE_MESSAGES.alreadyCheckedOut],
          '/api/attendance/check-out',
        ),
      },
      tooEarly: {
        summary: 'Before check-out opens',
        value: errorExample(
          409,
          'Conflict',
          [ATTENDANCE_MESSAGES.tooEarlyToCheckOut],
          '/api/attendance/check-out',
        ),
      },
    },
  })
  checkOut(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: UploadFile | undefined,
  ): Promise<AttendanceViewDto> {
    return this.attendance.checkOut(user, file);
  }

}
