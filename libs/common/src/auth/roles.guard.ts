import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from './roles.decorator.js';
import type { JwtPayload, UserRole } from './jwt-payload.js';

export const ROLE_FORBIDDEN_MESSAGE = 'Anda tidak memiliki akses untuk aksi ini';

/**
 * Runs after JwtAuthGuard, so `req.user` is already verified. No @Roles on a
 * handler means any signed-in role may call it.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<UserRole[] | undefined>(ROLES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!roles || roles.length === 0) return true;

    const { user } = ctx.switchToHttp().getRequest<{ user?: JwtPayload }>();
    if (user && roles.includes(user.role)) return true;
    throw new ForbiddenException([ROLE_FORBIDDEN_MESSAGE]);
  }
}
