import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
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
import { AttendanceViewDto } from './dto/attendance-view.dto.js';
import { CheckInDto } from './dto/check-in.dto.js';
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

  @Post('check-in')
  @HttpCode(201)
  @UseInterceptors(FileInterceptor('photo', uploadLimits))
  @ApiConsumes('multipart/form-data')
  @ApiBody(photoBody)
  @ApiOperation({
    summary: 'Check in with a photo',
    description:
      'The photo is required and checked three ways: declared type, magic bytes, size. The status is PRESENT before 09:00 Jakarta and LATE after. A second check-in on the same work date is 409.',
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
    description: 'Already checked in today.',
    type: ErrorResponseDto,
    example: errorExample(409, 'Conflict', [ATTENDANCE_MESSAGES.alreadyCheckedIn], '/api/attendance/check-in'),
  })
  checkIn(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: UploadFile | undefined,
    @Body() dto: CheckInDto,
  ): Promise<AttendanceViewDto> {
    return this.attendance.checkIn(user, file, dto.note);
  }
}
