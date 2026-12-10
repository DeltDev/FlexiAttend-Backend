import { ApiProperty } from '@nestjs/swagger';

/** The user object inside a login response. Never carries the password hash. */
export class LoginUserDto {
  @ApiProperty({ example: '8f14e45f-ceea-467a-9c05-4f0f0f1a2b3c' })
  id!: string;

  @ApiProperty({ example: 'budi@dexa.co.id' })
  email!: string;

  @ApiProperty({ example: 'EMPLOYEE', enum: ['EMPLOYEE', 'HRD_ADMIN'] })
  role!: string;

  @ApiProperty({
    example: '0d1c2b3a-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
    nullable: true,
    description: 'Linked employee id. Null for an HRD_ADMIN without an employee record.',
  })
  employeeId!: string | null;

  @ApiProperty({
    example: 'Budi Santoso',
    nullable: true,
    description: 'Employee full name; null when no employee record is linked.',
  })
  fullName!: string | null;
}

/** `POST /auth/login` success body (HTTP 200). */
export class LoginResponseDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'HS256 bearer token with claims sub, role, employeeId. Send it as Authorization: Bearer <token>.',
  })
  accessToken!: string;

  @ApiProperty({ example: 'Bearer' })
  tokenType!: string;

  @ApiProperty({
    example: 28800,
    description: 'Token lifetime in seconds (JWT_EXPIRES_IN; default 8 h).',
  })
  expiresIn!: number;

  @ApiProperty({ type: LoginUserDto })
  user!: LoginUserDto;
}

/**
 * The one error body both services return (US-1.3). Swagger reuses this
 * schema's property examples for every status, so a status-specific value
 * (400, 401, ...) must NOT live here. They live in the controller, next to
 * the `@ApiResponse` of that status. This schema only describes the shape.
 */
export class ErrorResponseDto {
  @ApiProperty({
    description: 'HTTP status code of the error. Same value as the response status.',
  })
  statusCode!: number;

  @ApiProperty({
    description:
      "HTTP reason phrase in English, e.g. 'Bad Request' or 'Unauthorized'. Comes from the status code, never from the message.",
  })
  error!: string;

  @ApiProperty({
    description:
      'Human-readable messages, always an array, in Bahasa Indonesia. Can hold several items (e.g. one per validation rule).',
    example: ['Terjadi kesalahan'],
  })
  message!: string[];

  @ApiProperty({ example: '/api/auth/login' })
  path!: string;

  @ApiProperty({ example: '2026-12-08T03:12:44.120Z' })
  timestamp!: string;
}
