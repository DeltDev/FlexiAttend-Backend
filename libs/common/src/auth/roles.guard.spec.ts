import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard.js';
import type { JwtPayload } from './jwt-payload.js';

function context(user?: Partial<JwtPayload>): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

function guardWith(roles: string[] | undefined) {
  const reflector = { getAllAndOverride: vi.fn().mockReturnValue(roles) } as unknown as Reflector;
  return new RolesGuard(reflector);
}

describe('RolesGuard (US-2.3)', () => {
  it('allows any signed-in role when the handler has no @Roles', () => {
    expect(guardWith(undefined).canActivate(context({ role: 'EMPLOYEE' }))).toBe(true);
    expect(guardWith([]).canActivate(context({ role: 'HRD_ADMIN' }))).toBe(true);
  });

  it('allows the listed role', () => {
    expect(guardWith(['HRD_ADMIN']).canActivate(context({ role: 'HRD_ADMIN' }))).toBe(true);
  });

  it('refuses the other role with a 403 envelope message', () => {
    try {
      guardWith(['HRD_ADMIN']).canActivate(context({ role: 'EMPLOYEE' }));
    } catch (error) {
      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).getStatus()).toBe(403);
      expect((error as ForbiddenException).getResponse()).toMatchObject({
        message: ['Anda tidak memiliki akses untuk aksi ini'],
      });
      return;
    }
    throw new Error('expected a ForbiddenException');
  });

  it('refuses a request that carries no user', () => {
    expect(() => guardWith(['EMPLOYEE']).canActivate(context(undefined))).toThrow(
      ForbiddenException,
    );
  });

  it('allows one of several listed roles', () => {
    expect(guardWith(['EMPLOYEE', 'HRD_ADMIN']).canActivate(context({ role: 'EMPLOYEE' }))).toBe(
      true,
    );
  });
});
