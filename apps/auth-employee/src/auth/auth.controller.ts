import { Body, Controller, Get, HttpCode, Ip, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, Public, SESSION_INVALID_MESSAGE, TOKEN_MESSAGES } from '@app/common';
import type { JwtPayload } from '@app/common';
import { AuthService } from './auth.service.js';
import { LoginDto, LOGIN_MESSAGES } from './dto/login.dto.js';
import { ErrorResponseDto, LoginResponseDto } from './dto/login-response.dto.js';
import { MeResponseDto } from './dto/me-response.dto.js';

/**
 * One correct error example per status. Swagger reuses the shared
 * ErrorResponseDto schema for every status, so the 401 values in that
 * schema must not be repeated here implicitly: each `@ApiResponse` carries
 * its own example with the matching statusCode, reason phrase and message.
 */
function errorExample(
  statusCode: number,
  error: string,
  message: string[],
  path = '/api/auth/login',
) {
  return {
    statusCode,
    error,
    message,
    path,
    timestamp: '2026-12-08T03:12:44.120Z',
  };
}

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @Public()
  @HttpCode(200)
  @ApiOperation({
    summary: 'Log in with e-mail and password (US-2.1)',
    description:
      'Public endpoint. The identifier is matched against users.email (case-insensitive), the password is checked with bcrypt, and on success a JWT {sub, role, employeeId} is returned and last_login_at is stamped. Five failed attempts per identifier and per IP within 15 minutes are throttled with 429.',
  })
  @ApiBody({ type: LoginDto })
  @ApiResponse({
    status: 200,
    description: 'Login succeeded; send the token as Authorization: Bearer <token>.',
    type: LoginResponseDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Validation failed (missing/short/long field, or a field other than identifier/password).',
    type: ErrorResponseDto,
    example: errorExample(400, 'Bad Request', [
      LOGIN_MESSAGES.identifierRequired,
      LOGIN_MESSAGES.passwordTooShort,
    ]),
  })
  @ApiResponse({
    status: 401,
    description: 'Unknown identifier or wrong password (same message; no account enumeration).',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', [LOGIN_MESSAGES.invalidCredentials]),
  })
  @ApiResponse({
    status: 403,
    description: 'Account is deactivated (is_active = 0); checked before the password.',
    type: ErrorResponseDto,
    example: errorExample(403, 'Forbidden', [LOGIN_MESSAGES.accountInactive]),
  })
  @ApiResponse({
    status: 429,
    description: 'Too many failed login attempts in 15 minutes (per identifier and per IP).',
    type: ErrorResponseDto,
    example: errorExample(429, 'Too Many Requests', [LOGIN_MESSAGES.tooManyAttempts]),
  })
  @ApiResponse({
    status: 500,
    description: 'Employee record missing for an EMPLOYEE account, or an unexpected server error.',
    type: ErrorResponseDto,
    examples: {
      employeeMissing: {
        summary: 'Employee record missing for an EMPLOYEE account',
        value: errorExample(500, 'Internal Server Error', [
          LOGIN_MESSAGES.employeeMissing,
        ]),
      },
      unexpected: {
        summary: 'Unexpected server error (no internals are exposed)',
        value: errorExample(500, 'Internal Server Error', [
          'Terjadi kesalahan pada server',
        ]),
      },
    },
  })
  login(@Body() dto: LoginDto, @Ip() ip: string) {
    return this.auth.login(dto, ip);
  }

  @Get('me')
  @ApiBearerAuth('bearer')
  @ApiOperation({
    summary: 'Return the signed-in user and linked employee profile (US-2.3)',
    description:
      'Identity comes from the verified token subject, never from a body or query id. A deactivated account is refused even when its token is still valid.',
  })
  @ApiResponse({
    status: 200,
    description: 'The caller profile. `employee` is null for an HRD_ADMIN without an employee record.',
    type: MeResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Missing, malformed, expired or invalid token, or a session whose user is inactive.',
    type: ErrorResponseDto,
    examples: {
      missing: {
        summary: 'No Authorization header',
        value: errorExample(401, 'Unauthorized', [TOKEN_MESSAGES.missing], '/api/auth/me'),
      },
      expired: {
        summary: 'Expired token',
        value: errorExample(401, 'Unauthorized', [TOKEN_MESSAGES.expired], '/api/auth/me'),
      },
      invalid: {
        summary: 'Bad signature or non-UUID subject',
        value: errorExample(401, 'Unauthorized', [TOKEN_MESSAGES.invalid], '/api/auth/me'),
      },
      inactive: {
        summary: 'Account deactivated after the token was issued',
        value: errorExample(401, 'Unauthorized', [SESSION_INVALID_MESSAGE], '/api/auth/me'),
      },
    },
  })
  me(@CurrentUser() user: JwtPayload) {
    return this.auth.me(user.sub);
  }

  @Post('logout')
  @HttpCode(204)
  @ApiBearerAuth('bearer')
  @ApiOperation({
    summary: 'Log out (US-2.3)',
    description:
      'No session store exists, so this is a 204 no-op for client symmetry. The token is discarded by the SPA; the server keeps no blacklist.',
  })
  @ApiResponse({ status: 204, description: 'Logged out; empty body. Safe to call twice.' })
  @ApiResponse({
    status: 401,
    description: 'The same token checks as GET /auth/me apply.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', [TOKEN_MESSAGES.missing], '/api/auth/logout'),
  })
  logout(): void {
    return;
  }
}
