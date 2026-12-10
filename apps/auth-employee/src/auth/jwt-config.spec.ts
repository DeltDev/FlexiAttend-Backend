import {
  DEFAULT_JWT_EXPIRES_IN_SECONDS,
  jwtExpiresInSeconds,
} from './jwt-config.js';

describe('jwtExpiresInSeconds', () => {
  it('defaults to 8 hours (28800 seconds)', () => {
    expect(jwtExpiresInSeconds(undefined)).toBe(28800);
  });

  it('uses the env value when set', () => {
    expect(jwtExpiresInSeconds('8h')).toBe(DEFAULT_JWT_EXPIRES_IN_SECONDS);
  });

  it('parses seconds', () => {
    expect(jwtExpiresInSeconds('900')).toBe(900);
    expect(jwtExpiresInSeconds(' 3600 ')).toBe(3600);
  });

  it.each([
    ['30s', 30],
    ['15m', 900],
    ['3h', 10800],
    ['8h', 28800],
    ['2d', 172800],
    ['7D', 604800],
  ])('parses %s as %i seconds', (raw, expected) => {
    expect(jwtExpiresInSeconds(raw)).toBe(expected);
  });

  it.each(['', 'abc', '8 hours', '8x', '-5', '0', '3.5h'])(
    'falls back to the default for %j',
    (raw) => {
      const value = jwtExpiresInSeconds(raw);
      expect(value).toBe(28800);
    },
  );

  it('never returns NaN, which would break signOptions', () => {
    for (const raw of [undefined, '', 'abc', '8h', '900']) {
      expect(Number.isFinite(jwtExpiresInSeconds(raw))).toBe(true);
    }
  });
});
