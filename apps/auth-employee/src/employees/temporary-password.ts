import { randomInt } from 'node:crypto';

const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const SYMBOLS = '#%*+?@';

function pick(source: string): string {
  return source[randomInt(source.length)];
}

/**
 * The temporary password for a new employee: 12 characters with at least one
 * of each class, so it satisfies the login rule (8..72).
 * `randomInt` is the cryptographic source; Math.random would be guessable.
 */
export function generateTemporaryPassword(): string {
  const chars = [pick(LOWER), pick(UPPER), pick(DIGITS), pick(SYMBOLS)];
  const all = LOWER + UPPER + DIGITS + SYMBOLS;
  while (chars.length < 12) chars.push(pick(all));
  // Fisher-Yates with the same secure source, so the first four are not fixed.
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}
