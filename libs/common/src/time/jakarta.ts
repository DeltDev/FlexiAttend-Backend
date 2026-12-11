/**
 * One clock for both services (US-4.1, NFR-C2).
 *
 * Instants are stored in UTC; `workDate` is the Asia/Jakarta calendar day.
 * The client never sends a time: the server decides both values, so a laptop
 * in another time zone cannot move a check-in to a different work day.
 */
export const APP_TIMEZONE = process.env.APP_TIMEZONE ?? 'Asia/Jakarta';

/** `YYYY-MM-DD` (en-CA writes the ISO order) in the application time zone. */
const dateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** `HH:mm`, 24-hour, in the application time zone. */
const clockFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function jakartaDate(at: Date = new Date()): string {
  return dateFormat.format(at);
}

export function jakartaClock(at: Date = new Date()): string {
  return clockFormat.format(at);
}

/** A check-in after `WORK_START` (default 09:00) is LATE. */
export function isLate(at: Date = new Date(), start = process.env.WORK_START ?? '09:00'): boolean {
  return jakartaClock(at) > start;
}

/** `WORK_END` (default 17:00): check-out is closed before this local time. */
export function isBeforeWorkEnd(
  at: Date = new Date(),
  end = process.env.WORK_END ?? '17:00',
): boolean {
  return jakartaClock(at) < end;
}

/** The configured local check-out opening time, `HH:mm`. */
export function workEnd(): string {
  return process.env.WORK_END ?? '17:00';
}

/** First and last day of the month that contains `at`, as Jakarta dates. */
export function currentMonthRange(at: Date = new Date()): { from: string; to: string } {
  const day = jakartaDate(at);
  return { from: `${day.slice(0, 7)}-01`, to: `${day.slice(0, 7)}-31` };
}
