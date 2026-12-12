import {
  HttpException,
  HttpStatus,
  Injectable,
  OnModuleDestroy,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';

interface Ticket {
  userId: string;
  expiresAt: number;
}

export const TICKET_MESSAGES = {
  invalid: 'Tiket stream tidak valid atau sudah dipakai',
  throttled: 'Terlalu banyak permintaan, coba lagi sebentar',
} as const;

/**
 * A ticket replaces the JWT in the stream address, because EventSource cannot
 * send an Authorization header and a token in the query string would land in
 * proxy logs. Tickets are single use, live under a minute and are throttled
 * per user. One process only: a restart drops every ticket, and the client
 * asks for a new one.
 */
@Injectable()
export class StreamTicketsService implements OnModuleDestroy {
  private readonly tickets = new Map<string, Ticket>();
  private readonly issued = new Map<string, number[]>();
  private readonly ttlMs = Number(process.env.SSE_TICKET_TTL_SECONDS ?? 60) * 1000;
  private readonly perMinute = Number(process.env.SSE_TICKET_PER_MINUTE ?? 10);
  private readonly sweep = setInterval(() => this.sweepExpired(), 60_000);

  issue(userId: string): { ticket: string; expiresAt: string } {
    this.throttle(userId);
    const ticket = randomBytes(32).toString('hex');
    const expiresAt = Date.now() + this.ttlMs;
    this.tickets.set(ticket, { userId, expiresAt });
    return { ticket, expiresAt: new Date(expiresAt).toISOString() };
  }

  /** Validates and spends in one step: a second call with the same value fails. */
  spend(ticket: string | undefined): string {
    if (!ticket) throw new UnauthorizedException([TICKET_MESSAGES.invalid]);
    const found = this.tickets.get(ticket);
    this.tickets.delete(ticket);
    if (!found) throw new UnauthorizedException([TICKET_MESSAGES.invalid]);
    if (found.expiresAt < Date.now()) {
      throw new UnauthorizedException([TICKET_MESSAGES.invalid]);
    }
    return found.userId;
  }

  private throttle(userId: string): void {
    const now = Date.now();
    const window = (this.issued.get(userId) ?? []).filter((at) => now - at < 60_000);
    if (window.length >= this.perMinute) {
      throw new HttpException([TICKET_MESSAGES.throttled], HttpStatus.TOO_MANY_REQUESTS);
    }
    window.push(now);
    this.issued.set(userId, window);
  }

  private sweepExpired(): void {
    const now = Date.now();
    for (const [ticket, entry] of this.tickets) {
      if (entry.expiresAt < now) this.tickets.delete(ticket);
    }
    for (const [userId, times] of this.issued) {
      const kept = times.filter((at) => now - at < 60_000);
      if (kept.length === 0) this.issued.delete(userId);
      else this.issued.set(userId, kept);
    }
  }

  onModuleDestroy(): void {
    clearInterval(this.sweep);
  }
}
