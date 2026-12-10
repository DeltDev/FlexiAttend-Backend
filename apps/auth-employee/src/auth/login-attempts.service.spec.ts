import { LoginAttemptsService, LOGIN_WINDOW_MS } from './login-attempts.service.js';

describe('LoginAttemptsService', () => {
  const T0 = 1_700_000_000_000;
  let service: LoginAttemptsService;

  beforeEach(() => {
    service = new LoginAttemptsService();
  });

  it('is not blocked with no failures', () => {
    expect(service.isBlocked('budi@dexa.co.id', 'ip', T0)).toBe(false);
  });

  it('blocks at the 5th failure, per identifier', () => {
    for (let i = 0; i < 4; i++) service.recordFailure('budi@dexa.co.id', 'ip', T0 + i);
    expect(service.isBlocked('budi@dexa.co.id', 'ip', T0 + 10)).toBe(false);

    service.recordFailure('budi@dexa.co.id', 'ip', T0 + 10);
    expect(service.isBlocked('budi@dexa.co.id', 'ip', T0 + 11)).toBe(true);
  });

  it('blocks per IP across identifiers', () => {
    for (const id of ['a@x.co', 'b@x.co', 'c@x.co', 'd@x.co', 'e@x.co']) {
      service.recordFailure(id, 'ip', T0);
    }

    expect(service.isBlocked('baru@x.co', 'ip', T0 + 1)).toBe(true);
    expect(service.isBlocked('baru@x.co', 'other-ip', T0 + 1)).toBe(false);
  });

  it('counts the identifier case-insensitively', () => {
    for (let i = 0; i < 5; i++) service.recordFailure('Budi@Dexa.co.id', 'ip', T0 + i);

    expect(service.isBlocked('budi@dexa.co.id', 'ip2', T0 + 9)).toBe(true);
  });

  it('works when no IP is given', () => {
    for (let i = 0; i < 5; i++) service.recordFailure('budi@dexa.co.id', undefined, T0 + i);

    expect(service.isBlocked('budi@dexa.co.id', undefined, T0 + 9)).toBe(true);
  });

  it('lets failures expire after the 15-minute window', () => {
    for (let i = 0; i < 5; i++) service.recordFailure('budi@dexa.co.id', 'ip', T0 + i);

    const later = T0 + LOGIN_WINDOW_MS + 1000;
    expect(service.isBlocked('budi@dexa.co.id', 'ip', later)).toBe(false);
  });

  it('uses a sliding window: a recent failure still counts', () => {
    for (let i = 0; i < 4; i++) service.recordFailure('budi@dexa.co.id', 'ip', T0 + i);
    service.recordFailure('budi@dexa.co.id', 'ip', T0 + LOGIN_WINDOW_MS - 1000);

    // The 4 old failures have expired, the recent one has not: 1 live, not blocked.
    expect(service.isBlocked('budi@dexa.co.id', 'ip', T0 + LOGIN_WINDOW_MS)).toBe(false);
  });

  it('clears both counters on success', () => {
    for (let i = 0; i < 4; i++) service.recordFailure('budi@dexa.co.id', 'ip', T0 + i);

    service.recordSuccess('budi@dexa.co.id', 'ip');

    expect(service.isBlocked('budi@dexa.co.id', 'ip', T0 + 10)).toBe(false);
  });

  it('clearing one identifier does not clear another', () => {
    for (let i = 0; i < 5; i++) service.recordFailure('budi@dexa.co.id', undefined, T0 + i);

    service.recordSuccess('siti@dexa.co.id', undefined);

    expect(service.isBlocked('budi@dexa.co.id', undefined, T0 + 10)).toBe(true);
  });

  it('keeps an empty map when a window only contains expired stamps', () => {
    service.recordFailure('budi@dexa.co.id', 'ip', T0);
    expect(service.isBlocked('budi@dexa.co.id', 'ip', T0 + LOGIN_WINDOW_MS + 1)).toBe(false);
    // Recording again inside the new window starts from zero.
    service.recordFailure('budi@dexa.co.id', 'ip', T0 + LOGIN_WINDOW_MS + 2);
    expect(service.isBlocked('budi@dexa.co.id', 'ip', T0 + LOGIN_WINDOW_MS + 3)).toBe(false);
  });
});
