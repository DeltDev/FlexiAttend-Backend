import { ApiProperty } from '@nestjs/swagger';

/**
 * The one error body both services return. Swagger reuses this schema's
 * property examples for every status, so a status-specific value must NOT
 * live here. They live in the controller, next to the `@ApiResponse`.
 */
export class ErrorResponseDto {
  @ApiProperty({
    description:
      'HTTP status code of the error. Same value as the response status.',
  })
  statusCode!: number;

  @ApiProperty({
    description:
      "HTTP reason phrase in English, e.g. 'Bad Request' or 'Unauthorized'. Comes from the status code, never from the message.",
  })
  error!: string;

  @ApiProperty({
    description:
      'Human-readable messages, always an array, in Bahasa Indonesia.',
    example: ['Terjadi kesalahan'],
  })
  message!: string[];

  @ApiProperty({ example: '/api/attendance/today' })
  path!: string;

  @ApiProperty({ example: '2026-12-08T03:12:44.120Z' })
  timestamp!: string;
}
