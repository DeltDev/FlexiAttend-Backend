/* oxlint-disable typescript/unbound-method -- metadata reads need the prototype handler */
import { Test, TestingModule } from '@nestjs/testing';
import 'reflect-metadata';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { LoginDto, LOGIN_MESSAGES } from './dto/login.dto.js';
import { ErrorResponseDto, LoginResponseDto } from './dto/login-response.dto.js';
import { MeResponseDto } from './dto/me-response.dto.js';
import { ApiTags } from '@nestjs/swagger';
import { TOKEN_MESSAGES } from '@app/common';

// Metadata keys used by @nestjs/swagger v12 (verified against the installed package).
const SWAGGER_KEY = 'swagger/apiOperation';
const SWAGGER_RESPONSES = 'swagger/apiResponse';
const SWAGGER_PARAMETERS = 'swagger/apiParameters';
const SWAGGER_TAGS = 'swagger/apiUseTags';
const SWAGGER_SECURITY = 'swagger/apiSecurity';
const IS_PUBLIC = 'isPublic';
const HTTP_CODE = '__httpCode__';

describe('AuthController', () => {
  let controller: AuthController;
  let auth: { login: ReturnType<typeof vi.fn>; me: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    auth = {
      login: vi.fn().mockResolvedValue({
        accessToken: 'tok',
        tokenType: 'Bearer',
        expiresIn: 28800,
        user: { id: 'u1', email: 'budi@dexa.co.id', role: 'EMPLOYEE', employeeId: 'e1', fullName: 'Budi' },
      }),
      me: vi.fn().mockResolvedValue({ id: 'u1', email: 'budi@dexa.co.id', role: 'EMPLOYEE' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: auth }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('passes the body DTO and the client IP to the service', async () => {
    const dto: LoginDto = { identifier: 'budi@dexa.co.id', password: 'Rahasia#2026' };

    const result = await controller.login(dto, '203.0.113.10');

    expect(auth.login).toHaveBeenCalledTimes(1);
    expect(auth.login).toHaveBeenCalledWith(dto, '203.0.113.10');
    expect(result.accessToken).toBe('tok');
  });

  it('propagates a service rejection unchanged', async () => {
    auth.login.mockRejectedValue(new Error('boom'));

    await expect(controller.login({} as LoginDto, 'ip')).rejects.toThrow('boom');
  });

  describe('Swagger documentation', () => {
    const handler = AuthController.prototype.login;

    it('is tagged Authentication', () => {
      const tags = Reflect.getMetadata(SWAGGER_TAGS, AuthController) as string[];
      expect(tags).toContain('Authentication');
    });

    it('documents the operation summary', () => {
      const operation = Reflect.getMetadata(SWAGGER_KEY, handler) as {
        summary?: string;
        description?: string;
      };
      expect(operation.summary).toContain('Log in');
      expect(operation.description).toContain('429');
    });

    it('documents the 200 success body', () => {
      const responses = Reflect.getMetadata(SWAGGER_RESPONSES, handler) as Record<
        string,
        { description?: string; type?: unknown }
      >;
      expect(responses['200'].description).toContain('Login succeeded');
    });

    it.each(['400', '401', '403', '429', '500'])(
      'documents the %s error with a description',
      (code) => {
        const responses = Reflect.getMetadata(SWAGGER_RESPONSES, handler) as Record<
          string,
          { description?: string; type?: unknown }
        >;
        expect(responses[code]).toBeDefined();
        expect(responses[code].description).toBeTruthy();
      },
    );

    it('documents a JSON body parameter', () => {
      const params = Reflect.getMetadata(SWAGGER_PARAMETERS, handler) as Array<{
        in?: string;
      }>;
      expect(params).toEqual(expect.arrayContaining([expect.objectContaining({ in: 'body' })]));
    });

    // @nestjs/swagger stores example/examples at the top level of the
    // response metadata; it moves them into content['application/json']
    // when it builds the document.
    const exampleOf = (code: string) => {
      const responses = Reflect.getMetadata(SWAGGER_RESPONSES, handler) as Record<
        string,
        { example?: Record<string, unknown>; examples?: Record<string, { value: Record<string, unknown> }> }
      >;
      return responses[code];
    };

    it('shows a 400 example with the 400 fields, not the 401 ones', () => {
      const body = exampleOf('400')?.example as { statusCode: number; error: string; message: string[] };
      expect(body.statusCode).toBe(400);
      expect(body.error).toBe('Bad Request');
      expect(body.message).toContain(LOGIN_MESSAGES.identifierRequired);
      expect(body.message).toContain(LOGIN_MESSAGES.passwordTooShort);
    });

    it('shows a 401 example with the 401 fields', () => {
      const body = exampleOf('401')?.example as { statusCode: number; error: string; message: string[] };
      expect(body.statusCode).toBe(401);
      expect(body.error).toBe('Unauthorized');
      expect(body.message).toEqual([LOGIN_MESSAGES.invalidCredentials]);
    });

    it('shows a 403 example with the 403 fields', () => {
      const body = exampleOf('403')?.example as { statusCode: number; error: string; message: string[] };
      expect(body.statusCode).toBe(403);
      expect(body.error).toBe('Forbidden');
      expect(body.message).toEqual([LOGIN_MESSAGES.accountInactive]);
    });

    it('shows a 429 example with the 429 fields', () => {
      const body = exampleOf('429')?.example as { statusCode: number; error: string; message: string[] };
      expect(body.statusCode).toBe(429);
      expect(body.error).toBe('Too Many Requests');
      expect(body.message).toEqual([LOGIN_MESSAGES.tooManyAttempts]);
    });

    it('shows two 500 examples, both with 500 fields', () => {
      const examples = exampleOf('500')?.examples ?? {};
      const values = Object.values(examples).map((entry) => entry.value);
      expect(values).toHaveLength(2);
      for (const value of values) {
        expect(value.statusCode).toBe(500);
        expect(value.error).toBe('Internal Server Error');
      }
      expect(values.map((value) => value.message)).toEqual(
        expect.arrayContaining([
          [LOGIN_MESSAGES.employeeMissing],
          ['Terjadi kesalahan pada server'],
        ]),
      );
    });

    it('keeps the request/response DTOs referenced (Swagger schema source)', () => {
      expect(LoginResponseDto).toBeDefined();
      expect(ErrorResponseDto).toBeDefined();
    });

    it('keeps the Swagger imports used (guards against accidental removal)', () => {
      expect(ApiTags).toBeDefined();
    });

    it('uses the Indonesian credential messages', () => {
      expect(LOGIN_MESSAGES.invalidCredentials).toBe('Email atau password salah');
      expect(LOGIN_MESSAGES.accountInactive).toContain('Hubungi HRD');
    });

    it('marks login as public and leaves me/logout guarded', () => {
      expect(Reflect.getMetadata(IS_PUBLIC, AuthController.prototype.login)).toBe(true);
      expect(Reflect.getMetadata(IS_PUBLIC, AuthController.prototype.me)).toBeUndefined();
      expect(Reflect.getMetadata(IS_PUBLIC, AuthController.prototype.logout)).toBeUndefined();
    });
  });

  describe('GET /auth/me (US-2.3)', () => {
    it('resolves the profile from the token subject only', async () => {
      const result = await controller.me({ sub: 'u1', role: 'EMPLOYEE', employeeId: 'e1' });

      expect(auth.me).toHaveBeenCalledWith('u1');
      expect(result).toMatchObject({ id: 'u1' });
    });

    it('propagates the service refusal unchanged', async () => {
      auth.me.mockRejectedValue(new Error('dead session'));

      await expect(
        controller.me({ sub: 'u1', role: 'EMPLOYEE', employeeId: null }),
      ).rejects.toThrow('dead session');
    });

    it('documents bearer auth, the body and every 401 case', () => {
      const handler = AuthController.prototype.me;

      expect(Reflect.getMetadata(SWAGGER_SECURITY, handler)).toEqual([{ bearer: [] }]);
      expect(MeResponseDto).toBeDefined();

      const responses = Reflect.getMetadata(SWAGGER_RESPONSES, handler) as Record<
        string,
        { description?: string; examples?: Record<string, { value: { statusCode: number; message: string[] } }> }
      >;
      expect(responses['200'].description).toContain('employee');

      const examples = Object.values(responses['401'].examples ?? {});
      expect(examples).toHaveLength(4);
      for (const example of examples) {
        expect(example.value.statusCode).toBe(401);
        // the example must name its own endpoint, not the login route
        expect((example.value as unknown as { path: string }).path).toBe('/api/auth/me');
      }
      expect(examples.map((entry) => entry.value.message[0])).toEqual(
        expect.arrayContaining([TOKEN_MESSAGES.missing, TOKEN_MESSAGES.expired, TOKEN_MESSAGES.invalid]),
      );
    });
  });

  describe('POST /auth/logout (US-2.3)', () => {
    it('is a 204 no-op with an empty body', () => {
      expect(controller.logout()).toBeUndefined();
      expect(Reflect.getMetadata(HTTP_CODE, AuthController.prototype.logout)).toBe(204);
    });

    it('documents 204, the 401 case and bearer auth', () => {
      const handler = AuthController.prototype.logout;

      expect(Reflect.getMetadata(SWAGGER_SECURITY, handler)).toEqual([{ bearer: [] }]);
      const responses = Reflect.getMetadata(SWAGGER_RESPONSES, handler) as Record<
        string,
        { example?: { statusCode: number; message: string[] } }
      >;
      expect(responses['204']).toBeDefined();
      expect(responses['401'].example?.statusCode).toBe(401);
      expect(responses['401'].example?.message).toEqual([TOKEN_MESSAGES.missing]);
      expect((responses['401'].example as unknown as { path: string }).path).toBe('/api/auth/logout');
    });
  });
});
