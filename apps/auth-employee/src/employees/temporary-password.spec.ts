import { generateTemporaryPassword } from './temporary-password.js';

describe('generateTemporaryPassword', () => {
  it('always builds 12 characters', () => {
    for (let i = 0; i < 50; i += 1) {
      expect(generateTemporaryPassword()).toHaveLength(12);
    }
  });

  it('keeps one lower, one upper, one digit and one symbol', () => {
    for (let i = 0; i < 50; i += 1) {
      const password = generateTemporaryPassword();
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[A-Z]/);
      expect(password).toMatch(/[0-9]/);
      expect(password).toMatch(/[#%*+?@]/);
    }
  });

  it('satisfies the login rule of 8 to 72 characters', () => {
    const password = generateTemporaryPassword();
    expect(password.length).toBeGreaterThanOrEqual(8);
    expect(password.length).toBeLessThanOrEqual(72);
  });

  it('does not repeat itself', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 20; i += 1) seen.add(generateTemporaryPassword());
    expect(seen.size).toBe(20);
  });
});
