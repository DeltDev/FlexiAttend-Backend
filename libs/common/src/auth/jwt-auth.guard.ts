import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from './public.decorator.js';
import type { JwtPayload } from './jwt-payload.js';
import { UserStatusService } from './user-status.service.js';

/** Every id in this project is a varchar(36) UUID (US-1.2). */
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const TOKEN_MESSAGES = {
  missing: 'Token tidak ditemukan',
  malformed: 'Format token tidak valid',
  expired: 'Sesi Anda telah berakhir, silakan login kembali',
  invalid: 'Token tidak valid',
} as const;

type AuthedRequest = Request & { user?: JwtPayload };

/**
 * Global guard (US-2.3): a route is private unless it carries @Public().
 * Each failure has its own sentence, so the SPA can tell "expired" from
 * "never signed in" without reading a status code.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly status: UserStatusService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const header = req.headers.authorization ?? '';
    if (!header) throw new UnauthorizedException([TOKEN_MESSAGES.missing]);

    const [scheme, token, extra] = header.split(' ');
    if (scheme !== 'Bearer' || !token || extra) {
      throw new UnauthorizedException([TOKEN_MESSAGES.malformed]);
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch (error) {
      const expired = (error as Error).name === 'TokenExpiredError';
      throw new UnauthorizedException([
        expired ? TOKEN_MESSAGES.expired : TOKEN_MESSAGES.invalid,
      ]);
    }

    // A correctly signed token with a non-UUID subject is forged or from
    // another system; the query below would never find it.
    if (typeof payload.sub !== 'string' || !UUID_RE.test(payload.sub)) {
      throw new UnauthorizedException([TOKEN_MESSAGES.invalid]);
    }

    await this.status.assertActive(payload.sub);
    req.user = payload;
    return true;
  }
}
