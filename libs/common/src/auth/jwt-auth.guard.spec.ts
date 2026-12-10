import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard, TOKEN_MESSAGES, UUID_RE } from './jwt-auth.guard.js';
import { UserStatusService, SESSION_INVALID_MESSAGE } from './user-status.service.js';
import type { JwtPayload } from './jwt-payload.js';

const USER_ID = '8f14e45f-ceea-467a-9c05-4f0f0f1a2b3c';

function context(headers: Record<string, string>, isPublic = false): ExecutionContext {
  const request = { headers, user: undefined as JwtPayload | undefined };
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => request }),
    // exposed for the assertions below
    ...({ isPublic, request } as object),
  } as unknown as ExecutionContext;
}

function guardWith(options: {
  isPublic?: boolean;
  verify?: (token: string) => Promise<JwtPayload>;
  assertActive?: (id: string) => Promise<void>;
}) {
  const reflector = {
    getAllAndOverride: vi.fn().mockReturnValue(options.isPublic ?? false),
  } as unknown as Reflector;
  const jwt = { verifyAsync: vi.fn(options.verify ?? (async () => payload())) };
  const status = { assertActive: vi.fn(options.assertActive ?? (async () => undefined)) };
  const guard = new JwtAuthGuard(
    reflector,
    jwt as unknown as JwtService,
    status as unknown as UserStatusService,
  );
  return { guard, jwt, status, reflector };
}

const payload = (over: Partial<JwtPayload> = {}): JwtPayload => ({
  sub: USER_ID,
  role: 'EMPLOYEE',
  employeeId: 'emp-1',
  ...over,
});

async function messageOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (error) {
    const res = (error as UnauthorizedException).getResponse() as { message: string[] };
    return res.message[0];
  }
  throw new Error('expected the guard to throw');
}

describe('JwtAuthGuard (US-2.3)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lets a @Public() route through without a header', async () => {
    const { guard, jwt } = guardWith({ isPublic: true });
    await expect(guard.canActivate(context({}))).resolves.toBe(true);
    expect(jwt.verifyAsync).not.toHaveBeenCalled();
  });

  it('answers 401 "Token tidak ditemukan" when no header is sent', async () => {
    const { guard } = guardWith({});
    expect(await messageOf(() => guard.canActivate(context({})))).toBe(TOKEN_MESSAGES.missing);
  });

  it('answers 401 "Format token tidak valid" for another scheme', async () => {
    const { guard } = guardWith({});
    expect(
      await messageOf(() => guard.canActivate(context({ authorization: 'Basic abc' }))),
    ).toBe(TOKEN_MESSAGES.malformed);
  });

  it('answers 401 "Format token tidak valid" for a Bearer without a token', async () => {
    const { guard } = guardWith({});
    expect(
      await messageOf(() => guard.canActivate(context({ authorization: 'Bearer' }))),
    ).toBe(TOKEN_MESSAGES.malformed);
  });

  it('answers 401 "Format token tidak valid" for extra segments', async () => {
    const { guard } = guardWith({});
    expect(
      await messageOf(() => guard.canActivate(context({ authorization: 'Bearer a b' }))),
    ).toBe(TOKEN_MESSAGES.malformed);
  });

  it('answers the session-expired sentence for an expired token', async () => {
    const { guard } = guardWith({
      verify: async () => {
        const error = new Error('jwt expired');
        error.name = 'TokenExpiredError';
        throw error;
      },
    });
    expect(
      await messageOf(() => guard.canActivate(context({ authorization: 'Bearer old' }))),
    ).toBe(TOKEN_MESSAGES.expired);
  });

  it('answers "Token tidak valid" for a bad signature', async () => {
    const { guard } = guardWith({
      verify: async () => {
        const error = new Error('invalid signature');
        error.name = 'JsonWebTokenError';
        throw error;
      },
    });
    expect(
      await messageOf(() => guard.canActivate(context({ authorization: 'Bearer forged' }))),
    ).toBe(TOKEN_MESSAGES.invalid);
  });

  it('answers "Token tidak valid" when a signed token carries a non-UUID subject', async () => {
    const { guard, status } = guardWith({ verify: async () => payload({ sub: 'not-a-uuid' }) });
    expect(
      await messageOf(() => guard.canActivate(context({ authorization: 'Bearer tok' }))),
    ).toBe(TOKEN_MESSAGES.invalid);
    expect(status.assertActive).not.toHaveBeenCalled();
  });

  it('answers "Sesi tidak valid..." when the account was deactivated', async () => {
    const { guard } = guardWith({
      assertActive: async () => {
        throw new UnauthorizedException([SESSION_INVALID_MESSAGE]);
      },
    });
    expect(
      await messageOf(() => guard.canActivate(context({ authorization: 'Bearer tok' }))),
    ).toBe(SESSION_INVALID_MESSAGE);
  });

  it('attaches the payload to req.user for a valid token', async () => {
    const { guard, status } = guardWith({});
    const ctx = context({ authorization: 'Bearer good' });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(status.assertActive).toHaveBeenCalledWith(USER_ID);
    const request = ctx.switchToHttp().getRequest<{ user?: JwtPayload }>();
    expect(request.user?.sub).toBe(USER_ID);
    expect(request.user?.role).toBe('EMPLOYEE');
  });

  it('accepts uppercase UUIDs in the subject', () => {
    expect(UUID_RE.test(USER_ID.toUpperCase())).toBe(true);
    expect(UUID_RE.test('8f14e45f-ceea-467a-9c05-4f0f0f1a2b3')).toBe(false);
  });
});
