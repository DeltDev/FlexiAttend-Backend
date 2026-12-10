import { Injectable } from '@nestjs/common';

/** FR-A4: 5 failed attempts per identifier and per IP in 15 minutes -> 429. */
export const LOGIN_MAX_FAILED_ATTEMPTS = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;

@Injectable()
export class LoginAttemptsService {
  private readonly attempts = new Map<string, number[]>();

  private key(kind: 'id' | 'ip', value: string): string {
    return `${kind}:${value.trim().toLowerCase()}`;
  }

  private live(key: string, now: number): number[] {
    const stamps = (this.attempts.get(key) ?? []).filter(
      (at) => now - at < LOGIN_WINDOW_MS,
    );
    if (stamps.length === 0) this.attempts.delete(key);
    else this.attempts.set(key, stamps);
    return stamps;
  }

  /** True when either counter already holds the failed-attempt limit. */
  isBlocked(identifier: string, ip?: string, now = Date.now()): boolean {
    if (this.live(this.key('id', identifier), now).length >= LOGIN_MAX_FAILED_ATTEMPTS) {
      return true;
    }
    if (ip) {
      return (
        this.live(this.key('ip', ip), now).length >= LOGIN_MAX_FAILED_ATTEMPTS
      );
    }
    return false;
  }

  recordFailure(identifier: string, ip?: string, now = Date.now()): void {
    for (const key of [this.key('id', identifier), ip ? this.key('ip', ip) : null]) {
      if (!key) continue;
      this.attempts.set(key, [...this.live(key, now), now]);
    }
  }

  /** A success clears the counters, so one typo does not lock the user out. */
  recordSuccess(identifier: string, ip?: string): void {
    this.attempts.delete(this.key('id', identifier));
    if (ip) this.attempts.delete(this.key('ip', ip));
  }
}
