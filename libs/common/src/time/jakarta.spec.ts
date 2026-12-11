import { currentMonthRange, isLate, jakartaClock, jakartaDate } from './jakarta.js';

describe('jakarta time helpers', () => {
  // 2026-12-11T02:30:00Z is 09:30 on the same day in Jakarta (+07:00).
  const lateMorning = new Date('2026-12-11T02:30:00Z');
  const earlyMorning = new Date('2026-12-11T01:30:00Z');

  it('formats the work date in Jakarta, not UTC', () => {
    // 18:30 UTC is already the next day in Jakarta.
    expect(jakartaDate(new Date('2026-12-10T18:30:00Z'))).toBe('2026-12-11');
  });

  it('formats the clock as 24-hour HH:mm', () => {
    expect(jakartaClock(lateMorning)).toBe('09:30');
  });

  it('marks a check-in after the work start as late', () => {
    expect(isLate(lateMorning)).toBe(true);
    expect(isLate(earlyMorning)).toBe(false);
    expect(isLate(lateMorning, '10:00')).toBe(false);
  });

  it('returns the current month as a date range', () => {
    expect(currentMonthRange(new Date('2026-12-11T02:30:00Z'))).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    });
  });
});
