import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { UserEntity } from '../entities/user.entity.js';
import { Repository } from 'typeorm';
import { EmployeeEntity } from '../entities/employee.entity.js';
import { LoginDto, LOGIN_MESSAGES } from './dto/login.dto.js';
import { LoginResponseDto } from './dto/login-response.dto.js';
import { JwtService } from '@nestjs/jwt';
import { LoginAttemptsService } from './login-attempts.service.js';
import { jwtExpiresInSeconds } from './jwt-config.js';
import bcrypt from 'bcryptjs';

/**
 * Login (US-2.1): one identifier field matched against `users.email`,
 * `bcrypt.compare` against the stored hash, JWT `{sub, role, employeeId}`,
 * and `last_login_at` stamped on success.
 *
 * Order matters, per the API contract:
 * 1. throttle check first, so a flooded identifier/IP gets 429 at once;
 * 2. `is_active = 0` before the password compare, so a deactivated account
 *    always answers 403 (even with a wrong password);
 * 3. unknown identifier and wrong password share one generic 401, so the
 *    response cannot be used to enumerate accounts.
 */
@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(UserEntity) private readonly users: Repository<UserEntity>,
    @InjectRepository(EmployeeEntity)
    private readonly employees: Repository<EmployeeEntity>,
    private readonly jwt: JwtService,
    private readonly attempts: LoginAttemptsService,
  ) {}

  async login(
    { identifier, password }: LoginDto,
    ip?: string,
  ): Promise<LoginResponseDto> {
    const email = identifier.trim().toLowerCase();

    if (this.attempts.isBlocked(email, ip)) {
      throw new HttpException(
        { message: [LOGIN_MESSAGES.tooManyAttempts] },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.users.findOne({ where: { email } });

    if (user && !user.isActive) {
      throw new ForbiddenException([LOGIN_MESSAGES.accountInactive]);
    }

    const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;

    if (!user || !ok) {
      this.attempts.recordFailure(email, ip);
      throw new UnauthorizedException([LOGIN_MESSAGES.invalidCredentials]);
    }

    const employee = await this.employees.findOne({
      where: { userId: user.id },
    });

    // An EMPLOYEE account with no employee row is a data defect: the token
    // would carry employeeId null and every later call would fail strangely.
    // Fail honestly here instead (contract: 500, generic message).
    if (user.role === 'EMPLOYEE' && !employee) {
      throw new HttpException(
        { message: [LOGIN_MESSAGES.employeeMissing] },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }

    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      role: user.role,
      employeeId: employee?.id ?? null,
    });

    await this.users.update({ id: user.id }, { lastLoginAt: new Date() });
    this.attempts.recordSuccess(email, ip);

    return {
      accessToken,
      tokenType: 'Bearer',
      // Same value the token was signed with; never hard-code a second number.
      expiresIn: jwtExpiresInSeconds(),
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        employeeId: employee?.id ?? null,
        fullName: employee?.fullName ?? null,
      },
    };
  }
}
