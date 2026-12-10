import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { HttpException, HttpStatus } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { AuthService } from './auth.service.js';
import { LoginAttemptsService } from './login-attempts.service.js';
import { UserEntity } from '../entities/user.entity.js';
import { EmployeeEntity } from '../entities/employee.entity.js';
import { LOGIN_MESSAGES } from './dto/login.dto.js';

const PASSWORD = 'Rahasia#2026';
const IP = '203.0.113.10';

const USER_ID = '8f14e45f-ceea-467a-9c05-4f0f0f1a2b3c';
const EMPLOYEE_ID = '5b6c7d8e-1f2a-4b3c-9d4e-5f6a7b8c9d01';

describe('AuthService.login', () => {
  let service: AuthService;
  let attempts: LoginAttemptsService;
  let users: { findOne: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
  let employees: { findOne: ReturnType<typeof vi.fn> };
  let jwt: { signAsync: ReturnType<typeof vi.fn> };
  let passwordHash: string;

  const employeeUser = () => ({
    id: USER_ID,
    email: 'budi@dexa.co.id',
    passwordHash,
    role: 'EMPLOYEE',
    isActive: 1,
    lastLoginAt: null,
  });

  const employeeRow = () => ({
    id: EMPLOYEE_ID,
    userId: USER_ID,
    fullName: 'Budi Santoso',
  });

  const dto = (over: Record<string, string> = {}) => ({
    identifier: 'budi@dexa.co.id',
    password: PASSWORD,
    ...over,
  });

  beforeAll(async () => {
    passwordHash = await bcrypt.hash(PASSWORD, 4);
  });

  beforeEach(async () => {
    delete process.env.JWT_EXPIRES_IN;

    users = { findOne: vi.fn(), update: vi.fn().mockResolvedValue({ affected: 1 }) };
    employees = { findOne: vi.fn() };
    jwt = { signAsync: vi.fn().mockResolvedValue('test-access-token') };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        LoginAttemptsService,
        { provide: getRepositoryToken(UserEntity), useValue: users },
        { provide: getRepositoryToken(EmployeeEntity), useValue: employees },
        { provide: JwtService, useValue: jwt },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    attempts = module.get<LoginAttemptsService>(LoginAttemptsService);
  });

  afterEach(() => {
    delete process.env.JWT_EXPIRES_IN;
    vi.restoreAllMocks();
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  describe('success', () => {
    beforeEach(() => {
      users.findOne.mockResolvedValue(employeeUser());
      employees.findOne.mockResolvedValue(employeeRow());
    });

    it('returns token, type, expiry and the safe user view (no hash)', async () => {
      const result = await service.login(dto(), IP);

      expect(result.accessToken).toBe('test-access-token');
      expect(result.tokenType).toBe('Bearer');
      // Default JWT_EXPIRES_IN is 8 h = 28800 seconds.
      expect(result.expiresIn).toBe(28800);
      expect(result.user).toEqual({
        id: USER_ID,
        email: 'budi@dexa.co.id',
        role: 'EMPLOYEE',
        employeeId: EMPLOYEE_ID,
        fullName: 'Budi Santoso',
      });
      expect(result).not.toHaveProperty('passwordHash');
      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('signs a JWT with sub, role and employeeId only', async () => {
      await service.login(dto(), IP);

      expect(jwt.signAsync).toHaveBeenCalledTimes(1);
      expect(jwt.signAsync).toHaveBeenCalledWith({
        sub: USER_ID,
        role: 'EMPLOYEE',
        employeeId: EMPLOYEE_ID,
      });
    });

    it('stamps lastLoginAt on success', async () => {
      await service.login(dto(), IP);

      expect(users.update).toHaveBeenCalledTimes(1);
      const [where, patch] = users.update.mock.calls[0];
      expect(where).toEqual({ id: USER_ID });
      expect(patch.lastLoginAt).toBeInstanceOf(Date);
    });

    it('matches the identifier case-insensitively and trims spaces', async () => {
      await service.login({ identifier: '  BUDI@Dexa.CO.ID ', password: PASSWORD }, IP);

      expect(users.findOne).toHaveBeenCalledWith({
        where: { email: 'budi@dexa.co.id' },
      });
    });

    it('reads the e-mail of the stored account back in the response', async () => {
      users.findOne.mockResolvedValue({ ...employeeUser(), email: 'Budi@Dexa.co.id' });

      const result = await service.login(dto(), IP);

      expect(result.user.email).toBe('Budi@Dexa.co.id');
    });

    it('returns employeeId null for an HRD_ADMIN with no employee record', async () => {
      users.findOne.mockResolvedValue({
        ...employeeUser(),
        role: 'HRD_ADMIN',
        email: 'hrd@dexa.co.id',
      });
      employees.findOne.mockResolvedValue(null);

      const result = await service.login(
        { identifier: 'hrd@dexa.co.id', password: PASSWORD },
        IP,
      );

      expect(jwt.signAsync).toHaveBeenCalledWith({
        sub: USER_ID,
        role: 'HRD_ADMIN',
        employeeId: null,
      });
      expect(result.user).toMatchObject({
        role: 'HRD_ADMIN',
        employeeId: null,
        fullName: null,
      });
    });

    it('keeps an HRD_ADMIN employeeId when an employee row exists', async () => {
      users.findOne.mockResolvedValue({ ...employeeUser(), role: 'HRD_ADMIN' });

      const result = await service.login(dto(), IP);

      expect(result.user.employeeId).toBe(EMPLOYEE_ID);
      expect(result.user.fullName).toBe('Budi Santoso');
    });

    it('reports the env lifetime, so the number matches the signed token', async () => {
      process.env.JWT_EXPIRES_IN = '1h';

      const result = await service.login(dto(), IP);

      expect(result.expiresIn).toBe(3600);
    });

    it('accepts a plain-seconds env lifetime', async () => {
      process.env.JWT_EXPIRES_IN = '900';

      const result = await service.login(dto(), IP);

      expect(result.expiresIn).toBe(900);
    });

    it('clears earlier failures, so one typo does not lock the user out', async () => {
      for (let i = 0; i < 4; i++) {
        await expect(
          service.login({ identifier: 'budi@dexa.co.id', password: 'salah-password' }, IP),
        ).rejects.toMatchObject({ status: 401 });
      }

      await service.login(dto(), IP); // success resets both counters

      for (let i = 0; i < 4; i++) {
        await expect(
          service.login({ identifier: 'budi@dexa.co.id', password: 'salah-password' }, IP),
        ).rejects.toMatchObject({ status: 401 });
      }

      // Still not blocked: the correct password works right after.
      await expect(service.login(dto(), IP)).resolves.toMatchObject({
        accessToken: 'test-access-token',
      });
      expect(attempts.isBlocked('budi@dexa.co.id', IP)).toBe(false);
    });
  });

  describe('rejected credentials', () => {
    it('answers 401 with the generic message for an unknown identifier', async () => {
      users.findOne.mockResolvedValue(null);

      await expect(service.login(dto({ identifier: 'ghost@dexa.co.id' }), IP)).rejects.toMatchObject({
        status: 401,
        response: { message: [LOGIN_MESSAGES.invalidCredentials] },
      });
      expect(jwt.signAsync).not.toHaveBeenCalled();
      expect(users.update).not.toHaveBeenCalled();
    });

    it('answers the same 401 for a wrong password (no account enumeration)', async () => {
      users.findOne.mockResolvedValue(employeeUser());

      await expect(
        service.login({ identifier: 'budi@dexa.co.id', password: 'bukan-password' }, IP),
      ).rejects.toMatchObject({
        status: 401,
        response: { message: [LOGIN_MESSAGES.invalidCredentials] },
      });
      expect(jwt.signAsync).not.toHaveBeenCalled();
      expect(users.update).not.toHaveBeenCalled();
    });

    it('does not trim the password: a trailing space is a wrong password', async () => {
      users.findOne.mockResolvedValue(employeeUser());

      await expect(
        service.login({ identifier: 'budi@dexa.co.id', password: `${PASSWORD} ` }, IP),
      ).rejects.toMatchObject({ status: 401 });
    });

    it('answers 403 for a deactivated account, even with a wrong password', async () => {
      users.findOne.mockResolvedValue({ ...employeeUser(), isActive: 0 });

      await expect(
        service.login({ identifier: 'budi@dexa.co.id', password: 'bukan-password' }, IP),
      ).rejects.toMatchObject({
        status: 403,
        response: { message: [LOGIN_MESSAGES.accountInactive] },
      });
      expect(jwt.signAsync).not.toHaveBeenCalled();
      // The employee row is not even read for a deactivated account.
      expect(employees.findOne).not.toHaveBeenCalled();
    });

    it('answers 403 for a deactivated account with the correct password too', async () => {
      users.findOne.mockResolvedValue({ ...employeeUser(), isActive: 0 });

      await expect(service.login(dto(), IP)).rejects.toMatchObject({ status: 403 });
    });

    it('fails with 500 when an EMPLOYEE account has no employee row', async () => {
      users.findOne.mockResolvedValue(employeeUser());
      employees.findOne.mockResolvedValue(null);

      await expect(service.login(dto(), IP)).rejects.toMatchObject({
        status: 500,
        response: { message: [LOGIN_MESSAGES.employeeMissing] },
      });
      expect(jwt.signAsync).not.toHaveBeenCalled();
      expect(users.update).not.toHaveBeenCalled();
    });

    it('answers 401 (not 500) when the password is wrong and the row is missing', async () => {
      users.findOne.mockResolvedValue(employeeUser());
      employees.findOne.mockResolvedValue(null);

      await expect(
        service.login({ identifier: 'budi@dexa.co.id', password: 'bukan-password' }, IP),
      ).rejects.toMatchObject({ status: 401 });
      // The password is checked before the employee row is read.
      expect(employees.findOne).not.toHaveBeenCalled();
    });
  });

  describe('throttle (FR-A4: 5 failures / 15 minutes -> 429)', () => {
    beforeEach(() => {
      users.findOne.mockResolvedValue(employeeUser());
      employees.findOne.mockResolvedValue(employeeRow());
    });

    const fail = (identifier = 'budi@dexa.co.id', ip: string = IP) =>
      service.login({ identifier, password: 'bukan-password' }, ip);

    it('blocks the 6th attempt for the same identifier, even with the right password', async () => {
      for (let i = 0; i < 5; i++) await expect(fail()).rejects.toMatchObject({ status: 401 });
      users.findOne.mockClear();

      await expect(service.login(dto(), IP)).rejects.toBeInstanceOf(HttpException);
      await expect(service.login(dto(), IP)).rejects.toMatchObject({
        status: HttpStatus.TOO_MANY_REQUESTS,
        response: { message: [LOGIN_MESSAGES.tooManyAttempts] },
      });
      // The throttle answers before the account is read again.
      expect(users.findOne).not.toHaveBeenCalled();
    });

    it('counts failures per IP across different identifiers', async () => {
      const ids = ['a@dexa.co.id', 'b@dexa.co.id', 'c@dexa.co.id', 'd@dexa.co.id', 'e@dexa.co.id'];
      users.findOne.mockResolvedValue(null);
      for (const id of ids) {
        await expect(fail(id)).rejects.toMatchObject({ status: 401 });
      }

      await expect(fail('baru@dexa.co.id')).rejects.toMatchObject({ status: 429 });
    });

    it('treats the identifier case-insensitively when counting', async () => {
      users.findOne.mockResolvedValue(null);
      for (let i = 0; i < 3; i++) {
        await expect(fail('Budi@dexa.co.id', '198.51.100.7')).rejects.toMatchObject({ status: 401 });
      }
      for (let i = 0; i < 2; i++) {
        await expect(fail('budi@DEXA.co.id', '198.51.100.7')).rejects.toMatchObject({ status: 401 });
      }

      await expect(fail('budi@dexa.co.id', '198.51.100.7')).rejects.toMatchObject({ status: 429 });
    });

    it('does not throttle a different identifier from a different IP', async () => {
      for (let i = 0; i < 5; i++) await expect(fail()).rejects.toMatchObject({ status: 401 });

      await expect(service.login(dto(), IP)).rejects.toMatchObject({ status: 429 });
      users.findOne.mockResolvedValue({ ...employeeUser(), id: 'lain', email: 'siti@dexa.co.id' });
      employees.findOne.mockResolvedValue({ id: 'emp-lain', userId: 'lain', fullName: 'Siti' });

      await expect(
        service.login({ identifier: 'siti@dexa.co.id', password: PASSWORD }, '198.51.100.99'),
      ).resolves.toMatchObject({ accessToken: 'test-access-token' });
    });
  });

  describe('server failures', () => {
    it('propagates a JWT signing failure and does not stamp lastLoginAt', async () => {
      users.findOne.mockResolvedValue(employeeUser());
      employees.findOne.mockResolvedValue(employeeRow());
      jwt.signAsync.mockRejectedValue(new Error('bad secret'));

      await expect(service.login(dto(), IP)).rejects.toThrow('bad secret');
      expect(users.update).not.toHaveBeenCalled();
    });

    it('propagates a database failure from the user lookup', async () => {
      users.findOne.mockRejectedValue(new Error('ORA-12170: TNS connect timeout'));

      await expect(service.login(dto(), IP)).rejects.toThrow('ORA-12170');
      expect(jwt.signAsync).not.toHaveBeenCalled();
    });

    it('propagates a failure while stamping lastLoginAt', async () => {
      users.findOne.mockResolvedValue(employeeUser());
      employees.findOne.mockResolvedValue(employeeRow());
      users.update.mockRejectedValue(new Error('ORA-00001: unique constraint'));

      await expect(service.login(dto(), IP)).rejects.toThrow('ORA-00001');
    });
  });
});

describe('AuthService.me (US-2.3)', () => {
  let service: AuthService;
  let users: { findOne: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
  let employees: { findOne: ReturnType<typeof vi.fn> };

  const user = (over: Record<string, unknown> = {}) => ({
    id: USER_ID,
    email: 'budi@dexa.co.id',
    role: 'EMPLOYEE',
    isActive: 1,
    createdAt: new Date('2024-02-28T02:10:00.000Z'),
    ...over,
  });

  const employee = (over: Record<string, unknown> = {}) => ({
    id: EMPLOYEE_ID,
    userId: USER_ID,
    fullName: 'Budi Santoso',
    employmentStatus: 'ACTIVE',
    phone: '081234567890',
    joinedAt: '2024-03-01',
    position: { id: 'pos-1', code: 'ENG', name: 'Engineering' },
    ...over,
  });

  beforeEach(async () => {
    users = { findOne: vi.fn(), update: vi.fn() };
    employees = { findOne: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        LoginAttemptsService,
        { provide: getRepositoryToken(UserEntity), useValue: users },
        { provide: getRepositoryToken(EmployeeEntity), useValue: employees },
        { provide: JwtService, useValue: { signAsync: vi.fn() } },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => vi.restoreAllMocks());

  it('returns the user and the linked employee with its position', async () => {
    users.findOne.mockResolvedValue(user());
    employees.findOne.mockResolvedValue(employee());

    const result = await service.me(USER_ID);

    expect(result).toEqual({
      id: USER_ID,
      email: 'budi@dexa.co.id',
      role: 'EMPLOYEE',
      isActive: true,
      employee: {
        id: EMPLOYEE_ID,
        fullName: 'Budi Santoso',
        position: { id: 'pos-1', code: 'ENG', name: 'Engineering' },
        employmentStatus: 'ACTIVE',
        phone: '081234567890',
        joinedAt: '2024-03-01',
      },
      createdAt: '2024-02-28T02:10:00.000Z',
    });
  });

  it('looks the account up by the token subject only', async () => {
    users.findOne.mockResolvedValue(user());
    employees.findOne.mockResolvedValue(employee());

    await service.me(USER_ID);

    expect(users.findOne).toHaveBeenCalledWith({ where: { id: USER_ID } });
    expect(employees.findOne).toHaveBeenCalledWith({
      where: { userId: USER_ID },
      relations: { position: true },
    });
  });

  it('answers employee null for an HRD admin without an employee record', async () => {
    users.findOne.mockResolvedValue(user({ role: 'HRD_ADMIN', email: 'hrd@dexa.co.id' }));
    employees.findOne.mockResolvedValue(null);

    const result = await service.me(USER_ID);

    expect(result.employee).toBeNull();
    expect(result.role).toBe('HRD_ADMIN');
  });

  it('keeps position null when the employee has no position row', async () => {
    users.findOne.mockResolvedValue(user());
    employees.findOne.mockResolvedValue(employee({ position: null }));

    const result = await service.me(USER_ID);

    expect(result.employee?.position).toBeNull();
  });

  it('refuses a deactivated account even with a valid token', async () => {
    users.findOne.mockResolvedValue(user({ isActive: 0 }));

    await expect(service.me(USER_ID)).rejects.toMatchObject({
      status: 401,
      response: { message: ['Sesi tidak valid, silakan login kembali'] },
    });
    expect(employees.findOne).not.toHaveBeenCalled();
  });

  it('refuses a user that no longer exists', async () => {
    users.findOne.mockResolvedValue(null);

    await expect(service.me(USER_ID)).rejects.toMatchObject({ status: 401 });
  });

  it('writes a Date joinedAt as a Jakarta calendar date', async () => {
    users.findOne.mockResolvedValue(user());
    employees.findOne.mockResolvedValue(employee({ joinedAt: new Date('2024-03-01T00:00:00.000Z') }));

    const result = await service.me(USER_ID);

    expect(result.employee?.joinedAt).toBe('2024-03-01');
  });

  it('never exposes the password hash', async () => {
    users.findOne.mockResolvedValue(user({ passwordHash: 'secret-hash' }));
    employees.findOne.mockResolvedValue(employee());

    const result = await service.me(USER_ID);

    expect(JSON.stringify(result)).not.toContain('secret-hash');
  });
});
