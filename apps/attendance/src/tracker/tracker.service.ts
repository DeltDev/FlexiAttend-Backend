import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { currentMonthRange, jakartaDate, type JwtPayload } from '@app/common';
import { TrackerQueryDto } from './dto/tracker-query.dto.js';

const DAY_MS = 86_400_000;

/** Mon-Fri, by getUTCDay(): 0 is Sunday. No holiday calendar. */
const WORK_DAYS = new Set([1, 2, 3, 4, 5]);

export type TrackerDayStatus =
  | 'PRESENT'
  | 'LATE'
  | 'IN_PROGRESS'
  | 'ABSENT'
  | 'NOT_STARTED'
  | 'OFF_DAY'
  | 'FUTURE';

export interface TrackerDayDto {
  date: string;
  status: TrackerDayStatus;
  expected: boolean;
  checkInAt: string | null;
  checkOutAt: string | null;
  durationMinutes: number | null;
  attendanceId: string | null;
  note: string | null;
}

export interface TrackerResultDto {
  range: { from: string; to: string };
  totals: {
    expectedDays: number;
    attendedDays: number;
    presentDays: number;
    lateDays: number;
    absentDays: number;
    attendanceRate: number;
    punctualityRate: number;
    totalMinutes: number;
    averageMinutes: number;
  };
  streak: { current: number; longest: number };
  days: TrackerDayDto[];
}

export const TRACKER_MESSAGES = {
  employeeOnly: 'Hanya karyawan yang dapat mengakses pelacak kehadiran',
  invalidRange: 'Tanggal awal tidak boleh setelah tanggal akhir',
  rangeTooLong: 'Rentang tanggal maksimal 366 hari',
  noEmployee: 'Data karyawan tidak ditemukan',
} as const;

@Injectable()
export class TrackerService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * One read for the whole period, then every rule in memory. Weekend,
   * absence and streak rules are relative to "today", so they stay testable
   * here instead of becoming a SQL puzzle.
   */
  async tracker(user: JwtPayload, query: TrackerQueryDto): Promise<TrackerResultDto> {
    if (user.role !== 'EMPLOYEE' || !user.employeeId) {
      throw new ForbiddenException([TRACKER_MESSAGES.employeeOnly]);
    }
    const { from, to } = this.resolveRange(query.from, query.to);

    const employees: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT ID, TO_CHAR(JOINEDAT, 'YYYY-MM-DD') AS JOINEDAT
         FROM EMPLOYEES WHERE ID = :1`,
      [user.employeeId],
    );
    if (!employees[0]) throw new NotFoundException([TRACKER_MESSAGES.noEmployee]);
    const joinedAt = employees[0].JOINEDAT ? String(employees[0].JOINEDAT) : null;

    const rows: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT ID, TO_CHAR(WORKDATE, 'YYYY-MM-DD') AS WORKDATE, STATUS,
              CHECKINAT, CHECKOUTAT, DURATIONMINUTES, NOTE
         FROM ATTENDANCES
        WHERE EMPLOYEEID = :1
          AND WORKDATE BETWEEN TO_DATE(:2, 'YYYY-MM-DD') AND TO_DATE(:3, 'YYYY-MM-DD')
        ORDER BY WORKDATE DESC`,
      [user.employeeId, from, to],
    );
    const byDate = new Map(rows.map((row) => [String(row.WORKDATE), row]));

    const today = jakartaDate();
    const days: TrackerDayDto[] = [];
    for (const date of this.eachDay(from, to)) {
      days.push(this.classify(date, today, joinedAt, byDate.get(date)));
    }

    const expected = days.filter((day) => day.expected);
    const attended = expected.filter((day) => day.status !== 'ABSENT' && day.status !== 'NOT_STARTED');
    const present = expected.filter((day) => day.status === 'PRESENT' || day.status === 'IN_PROGRESS');
    const late = expected.filter((day) => day.status === 'LATE');
    const absent = expected.filter((day) => day.status === 'ABSENT');
    const completed = days.filter((day) => day.durationMinutes !== null);
    const totalMinutes = completed.reduce((sum, day) => sum + (day.durationMinutes ?? 0), 0);

    return {
      range: { from, to },
      totals: {
        expectedDays: expected.length,
        attendedDays: attended.length,
        presentDays: present.length,
        lateDays: late.length,
        absentDays: absent.length,
        attendanceRate: rate(attended.length, expected.length),
        punctualityRate: rate(present.length, attended.length),
        totalMinutes,
        averageMinutes: completed.length ? Math.round(totalMinutes / completed.length) : 0,
      },
      streak: this.streaks(expected, today),
      days,
    };
  }

  /** One classification per day, with "expected" driving every total. */
  private classify(
    date: string,
    today: string,
    joinedAt: string | null,
    row: Record<string, unknown> | undefined,
  ): TrackerDayDto {
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    const working = WORK_DAYS.has(weekday);
    const beforeJoin = joinedAt !== null && date < joinedAt;
    const base = {
      date,
      checkInAt: row ? new Date(row.CHECKINAT as string).toISOString() : null,
      checkOutAt: row?.CHECKOUTAT ? new Date(row.CHECKOUTAT as string).toISOString() : null,
      durationMinutes:
        row && row.DURATIONMINUTES !== null && row.DURATIONMINUTES !== undefined
          ? Number(row.DURATIONMINUTES)
          : null,
      attendanceId: row ? String(row.ID) : null,
      note: row ? ((row.NOTE as string | null) ?? null) : null,
    };

    if (date > today) return { ...base, status: 'FUTURE', expected: false };

    const expected = working && !beforeJoin;
    // A row on a weekend still happened: show it, but do not count it as an
    // expected working day, so the rates stay about working days only.
    if (row) {
      const status =
        row.CHECKOUTAT === null || row.CHECKOUTAT === undefined
          ? date === today
            ? 'IN_PROGRESS'
            : 'PRESENT'
          : String(row.STATUS) === 'LATE'
            ? 'LATE'
            : 'PRESENT';
      return { ...base, status, expected };
    }
    if (!expected) return { ...base, status: 'OFF_DAY', expected: false };
    return {
      ...base,
      status: date === today ? 'NOT_STARTED' : 'ABSENT',
      expected: true,
    };
  }

  /**
   * Current: a run that ends at the last expected day. Today counts only when
   * a row exists, so a morning without a check-in does not break yesterday's
   * streak. Longest: the longest run inside the requested range.
   */
  private streaks(expected: TrackerDayDto[], today: string): { current: number; longest: number } {
    const ascending = [...expected].sort((a, b) => a.date.localeCompare(b.date));
    let longest = 0;
    let run = 0;
    for (const day of ascending) {
      if (day.status === 'ABSENT' || day.status === 'NOT_STARTED') {
        run = 0;
      } else {
        run += 1;
        longest = Math.max(longest, run);
      }
    }

    let index = ascending.length - 1;
    if (index >= 0 && ascending[index].date === today && ascending[index].status === 'NOT_STARTED') {
      index -= 1;
    }
    let current = 0;
    while (index >= 0) {
      const status = ascending[index].status;
      if (status === 'ABSENT' || status === 'NOT_STARTED') break;
      current += 1;
      index -= 1;
    }
    return { current, longest };
  }

  private resolveRange(from?: string, to?: string): { from: string; to: string } {
    const month = currentMonthRange();
    const range = { from: from ?? month.from, to: to ?? month.to };
    const start = Date.parse(`${range.from}T00:00:00Z`);
    const end = Date.parse(`${range.to}T00:00:00Z`);
    if (Number.isNaN(start) || Number.isNaN(end)) {
      throw new BadRequestException(['Format tanggal harus YYYY-MM-DD']);
    }
    if (start > end) throw new BadRequestException([TRACKER_MESSAGES.invalidRange]);
    if ((end - start) / DAY_MS > 366) throw new BadRequestException([TRACKER_MESSAGES.rangeTooLong]);
    return range;
  }

  /** Every calendar day of the range, most recent first. */
  private eachDay(from: string, to: string): string[] {
    const days: string[] = [];
    const end = Date.parse(`${to}T00:00:00Z`);
    for (let at = end; at >= Date.parse(`${from}T00:00:00Z`); at -= DAY_MS) {
      days.push(new Date(at).toISOString().slice(0, 10));
    }
    return days;
  }
}

/** One decimal, and zero on an empty divisor: never NaN. */
function rate(part: number, whole: number): number {
  if (whole === 0) return 0;
  return Math.round((part / whole) * 1000) / 10;
}
