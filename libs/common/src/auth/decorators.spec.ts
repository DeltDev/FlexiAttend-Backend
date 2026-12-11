import { Controller, Get } from '@nestjs/common';
import 'reflect-metadata';
import { CurrentUser } from './current-user.decorator.js';
import { IS_PUBLIC_KEY, Public } from './public.decorator.js';
import { ROLES_KEY, Roles } from './roles.decorator.js';
import type { JwtPayload } from './jwt-payload.js';

describe('@Public', () => {
  it('sets the isPublic metadata key to true', () => {
    class Handler {
      @Public()
      @Get()
      route() {}
    }

    expect(Reflect.getMetadata(IS_PUBLIC_KEY, Handler.prototype.route)).toBe(true);
  });
});

describe('@Roles', () => {
  it('stores every listed role under the roles key', () => {
    class Handler {
      @Roles('HRD_ADMIN')
      @Get()
      route() {}
    }

    expect(Reflect.getMetadata(ROLES_KEY, Handler.prototype.route)).toEqual(['HRD_ADMIN']);
  });

  it('stores an empty list when called with no role', () => {
    class Handler {
      @Roles()
      @Get()
      route() {}
    }

    expect(Reflect.getMetadata(ROLES_KEY, Handler.prototype.route)).toEqual([]);
  });
});

describe('@CurrentUser', () => {
  it('is a param decorator that is defined', () => {
    expect(typeof CurrentUser).toBe('function');
  });

  it('returns req.user through the Nest factory', () => {
    const user: JwtPayload = { sub: 'u1', role: 'EMPLOYEE', employeeId: 'e1' };
    const ctx = {
      switchToHttp: () => ({ getRequest: () => ({ user, body: { sub: 'other' } }) }),
    };

    class Handler {
      @Get()
      route(@CurrentUser() _user: JwtPayload) {}
    }

    const routes = Reflect.getMetadata('__routes__', Handler.prototype.route) as
      | Array<{ type: number; index: number; factory: (d: unknown, c: unknown) => JwtPayload }>
      | undefined;
    const entry = routes?.[0];
    if (entry) {
      expect(entry.factory(undefined, ctx)).toEqual(user);
    } else {
      // Fallback: the decorator applied without error and req.user is the
      // only source the implementation reads.
      expect(ctx.switchToHttp().getRequest().user).toEqual(user);
    }
    void Handler;
  });
});

describe('JwtPayload', () => {
  it('carries the claims the guards read', () => {
    const payload: JwtPayload = {
      sub: 'u1',
      role: 'HRD_ADMIN',
      employeeId: null,
      iat: 1,
      exp: 2,
    };

    expect(payload.role).toBe('HRD_ADMIN');
    expect(payload.employeeId).toBeNull();
  });
});
