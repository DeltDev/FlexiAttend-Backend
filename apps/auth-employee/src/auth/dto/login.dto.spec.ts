import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LoginDto, LOGIN_MESSAGES } from './login.dto.js';

describe('LoginDto', () => {
  async function errorsFor(input: Record<string, unknown>) {
    const dto = plainToInstance(LoginDto, input);
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    return errors;
  }

  it('accepts the seeded login pair', async () => {
    const errors = await errorsFor({ identifier: 'budi@dexa.co.id', password: 'Rahasia#2026' });
    expect(errors).toHaveLength(0);
  });

  it('accepts the minimum and maximum lengths', async () => {
    expect(await errorsFor({ identifier: 'a@b', password: '12345678' })).toHaveLength(0);
    expect(
      await errorsFor({ identifier: 'a'.repeat(150), password: 'p'.repeat(72) }),
    ).toHaveLength(0);
  });

  it('rejects a missing identifier', async () => {
    const errors = await errorsFor({ password: 'Rahasia#2026' });
    expect(errors.map((e) => e.property)).toContain('identifier');
    const err = errors.find((e) => e.property === 'identifier');
    expect(Object.values(err?.constraints ?? {})).toContain(LOGIN_MESSAGES.identifierRequired);
  });

  it('rejects a missing password', async () => {
    const errors = await errorsFor({ identifier: 'budi@dexa.co.id' });
    const err = errors.find((e) => e.property === 'password');
    expect(err).toBeDefined();
    expect(Object.values(err?.constraints ?? {})).toContain(LOGIN_MESSAGES.passwordRequired);
  });

  it('rejects a non-string identifier', async () => {
    const errors = await errorsFor({ identifier: 42, password: 'Rahasia#2026' });
    expect(errors.map((e) => e.property)).toContain('identifier');
  });

  it('rejects a non-string password', async () => {
    const errors = await errorsFor({ identifier: 'budi@dexa.co.id', password: 12345678 });
    expect(errors.map((e) => e.property)).toContain('password');
  });

  it('rejects an identifier shorter than 3 characters', async () => {
    const errors = await errorsFor({ identifier: 'ab', password: 'Rahasia#2026' });
    const err = errors.find((e) => e.property === 'identifier');
    expect(Object.values(err?.constraints ?? {})).toContain(LOGIN_MESSAGES.identifierTooShort);
  });

  it('rejects an identifier longer than 150 characters', async () => {
    const errors = await errorsFor({ identifier: 'a'.repeat(151), password: 'Rahasia#2026' });
    const err = errors.find((e) => e.property === 'identifier');
    expect(Object.values(err?.constraints ?? {})).toContain(LOGIN_MESSAGES.identifierTooLong);
  });

  it('rejects a password shorter than 8 characters', async () => {
    const errors = await errorsFor({ identifier: 'budi@dexa.co.id', password: 'short' });
    const err = errors.find((e) => e.property === 'password');
    expect(Object.values(err?.constraints ?? {})).toContain(LOGIN_MESSAGES.passwordTooShort);
  });

  it('rejects a password longer than 72 characters (bcrypt ignores the rest)', async () => {
    const errors = await errorsFor({ identifier: 'budi@dexa.co.id', password: 'p'.repeat(73) });
    const err = errors.find((e) => e.property === 'password');
    expect(Object.values(err?.constraints ?? {})).toContain(LOGIN_MESSAGES.passwordTooLong);
  });

  it('rejects an unknown field such as email', async () => {
    const errors = await errorsFor({
      identifier: 'budi@dexa.co.id',
      password: 'Rahasia#2026',
      email: 'budi@dexa.co.id',
    });
    expect(errors.map((e) => e.property)).toContain('email');
  });

  it('gives an Indonesian message for every rule', async () => {
    const errors = await errorsFor({ identifier: 'ab', password: 'short' });
    const messages = errors.flatMap((e) => Object.values(e.constraints ?? {}));
    expect(messages).toEqual(
      expect.arrayContaining([
        LOGIN_MESSAGES.identifierTooShort,
        LOGIN_MESSAGES.passwordTooShort,
      ]),
    );
  });
});
