/**
 * Token lifetime in seconds, parsed from JWT_EXPIRES_IN.
 *
 * `.env.example` writes it as `8h`, so a bare `Number(...)` gives NaN and a
 * plain string is not assignable to the JWT library's `signOptions.expiresIn`
 * (`number | StringValue`). This helper is the single source of truth: the
 * module signs with it and the login response reports the same number.
 */
export const DEFAULT_JWT_EXPIRES_IN_SECONDS = 28800; // 8 h, per the API contract

const UNIT_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
};

export function jwtExpiresInSeconds(
  raw: string | undefined = process.env.JWT_EXPIRES_IN,
): number {
  if (!raw) return DEFAULT_JWT_EXPIRES_IN_SECONDS;

  const value = raw.trim().toLowerCase();
  if (/^\d+$/.test(value)) return Number(value) || DEFAULT_JWT_EXPIRES_IN_SECONDS;

  const match = /^(\d+)(s|m|h|d)$/.exec(value);
  if (match) {
    const seconds = Number(match[1]) * UNIT_SECONDS[match[2]];
    return seconds || DEFAULT_JWT_EXPIRES_IN_SECONDS;
  }

  return DEFAULT_JWT_EXPIRES_IN_SECONDS;
}
