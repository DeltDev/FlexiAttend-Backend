import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '@app/common';
import { PositionsService, type PositionView } from './positions.service.js';
import { ErrorResponseDto } from '../auth/dto/login-response.dto.js';

class PositionViewDto {
  static readonly schema = {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        id: { type: 'string', example: 'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d' },
        code: { type: 'string', example: 'IT-DEV' },
        name: { type: 'string', example: 'Backend Developer' },
      },
    },
  };
}

@ApiTags('Positions')
@ApiBearerAuth('bearer')
@Controller('positions')
@Roles('HRD_ADMIN')
export class PositionsController {
  constructor(private readonly positions: PositionsService) {}

  @Get()
  @ApiOperation({
    summary: 'List every position, ordered by name (US-3.1)',
    description:
      'Read-only reference data for the employee filter and the create/edit forms. There is no POST, PUT or DELETE on purpose: positions are seeded by migration 004.',
  })
  @ApiResponse({
    status: 200,
    description: 'All positions.',
    schema: PositionViewDto.schema,
  })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: {
      statusCode: 401,
      error: 'Unauthorized',
      message: ['Token tidak ditemukan'],
      path: '/api/positions',
      timestamp: '2026-12-08T03:12:44.120Z',
    },
  })
  @ApiResponse({
    status: 403,
    description: 'The caller is not an HRD admin.',
    type: ErrorResponseDto,
    example: {
      statusCode: 403,
      error: 'Forbidden',
      message: ['Anda tidak memiliki akses untuk aksi ini'],
      path: '/api/positions',
      timestamp: '2026-12-08T03:12:44.120Z',
    },
  })
  findAll(): Promise<PositionView[]> {
    return this.positions.findAll();
  }
}
