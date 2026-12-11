import { Controller, Get, Param, ParseUUIDPipe, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { createReadStream } from 'node:fs';
import type { Response } from 'express';
import { CurrentUser } from '@app/common';
import type { JwtPayload } from '@app/common';
import { AttendanceService } from './attendance.service.js';
import { ErrorResponseDto } from '../common/error-response.dto.js';

/**
 * Photo bytes. The `<img>` tag cannot send the bearer header, so the SPA
 * fetches this URL as a blob.
 */
@ApiTags('Attendance')
@ApiBearerAuth('bearer')
@Controller('attendance')
export class AttendancePhotosController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get(':id/photos/:kind')
  @ApiOperation({
    summary: 'Photo proof of one attendance',
    description:
      'HRD may read any photo; an employee may read only their own. The file name comes from the database, never from the request.',
  })
  @ApiParam({ name: 'id', example: '7c9e6679-7425-40de-944b-e07fc1f90ae7' })
  @ApiParam({ name: 'kind', enum: ['CHECK_IN', 'CHECK_OUT'] })
  @ApiResponse({ status: 200, description: 'The image bytes.', content: { 'image/jpeg': {} } })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: {
      statusCode: 401,
      error: 'Unauthorized',
      message: ['Token tidak ditemukan'],
      path: '/api/attendance/7c9e6679-7425-40de-944b-e07fc1f90ae7/photos/CHECK_IN',
      timestamp: '2026-12-11T02:30:00.000Z',
    },
  })
  @ApiResponse({
    status: 403,
    description: "An employee asks for another employee's photo.",
    type: ErrorResponseDto,
    example: {
      statusCode: 403,
      error: 'Forbidden',
      message: ['Anda tidak memiliki akses untuk aksi ini'],
      path: '/api/attendance/7c9e6679-7425-40de-944b-e07fc1f90ae7/photos/CHECK_IN',
      timestamp: '2026-12-11T02:30:00.000Z',
    },
  })
  @ApiResponse({
    status: 404,
    description: 'No such attendance, no photo of that kind, or the file is gone.',
    type: ErrorResponseDto,
    example: {
      statusCode: 404,
      error: 'Not Found',
      message: ['Foto tidak ditemukan'],
      path: '/api/attendance/7c9e6679-7425-40de-944b-e07fc1f90ae7/photos/CHECK_IN',
      timestamp: '2026-12-11T02:30:00.000Z',
    },
  })
  async photo(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('kind') kind: 'CHECK_IN' | 'CHECK_OUT',
    @CurrentUser() user: JwtPayload,
    @Res() response: Response,
  ): Promise<void> {
    const file = await this.attendance.photoFile(id, kind, user);
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader('Cache-Control', 'private, max-age=300');
    response.setHeader('Content-Disposition', 'inline');
    createReadStream(file.path).pipe(response);
  }
}
