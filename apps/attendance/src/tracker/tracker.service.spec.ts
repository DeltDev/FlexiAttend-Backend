import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { TrackerService } from './tracker.service.js';

/**
 * Fixed "today": Saturday 2026-12-12, 09:00 in Jakarta. Weekend and absence
 * rules are relative to it, so the clock is frozen instead of waited for.
 */
const NOW = new Date('2026-12-12T02:00:00Z');

const token = { sub: 'u1', role: 'EMPLOYEE' as const, employeeId: 'e1' };

interface Row {
  ID: string;
  WORKDATE: string;
  STATUS: string;
  CHECKINAT: Date;
  CHECKOUTAT: Date | null;
  DURATIONMINUTES: number | null;
  NOTE: string | null;
}

function row(workDate: string, status: string, minutes: number | null): Row {
  return {
    ID: `a-${workDate}`,
    WORKDATE: workDate,
    STATUS: status,
    CHECKINAT: new Date(`${workDate}T01:00:00Z`),
    CHECKOUTAT: minutes === null ? null : new Date(`${workDate}T09:00:00Z`),
    DURATIONMINUTES: minutes,
    NOTE: null,
  };
}

function serviceWith(rows: Row[], joinedAt = '2026-01-01') {
  const query = vi.fn(async (sql: string) => {
    if (sql.includes('FROM EMPLOYEES')) return [{ ID: 'e1', JOINEDAT: joinedAt }];
    if (sql.includes('FROM ATTENDANCES')) return rows;
    return [];
  });
  return { service: new TrackerService({ query } as never), query };
}

describe('TrackerService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('classifies every calendar day and counts only expected working days', async () => {
    const { service } = serviceWith([row('2026-12-10', 'PRESENT', 480)]);

    const result = await service.tracker(token, { from: '2026-12-10', to: '2026-12-12' });

    expect(result.days.map((day) => [day.date, day.status, day.expected])).toEqual([
      ['2026-12-12', 'OFF_DAY', false], // Saturday
      ['2026-12-11', 'ABSENT', true], // Friday, no row
      ['2026-12-10', 'PRESENT', true],
    ]);
    expect(result.totals).toEqual({
      expectedDays: 2,
      attendedDays: 1,
      presentDays: 1,
      lateDays: 0,
      absentDays: 1,
      attendanceRate: 50,
      punctualityRate: 100,
      totalMinutes: 480,
      averageMinutes: 480,
    });
  });

  it('shows a weekend row without counting it as expected', async () => {
    const { service } = serviceWith([row('2026-12-12', 'PRESENT', null)]);

    const result = await service.tracker(token, { from: '2026-12-12', to: '2026-12-12' });

    expect(result.days[0]).toMatchObject({ status: 'IN_PROGRESS', expected: false });
    expect(result.totals.expectedDays).toBe(0);
    expect(result.totals.attendanceRate).toBe(0);
  });

  it('never treats a day before the join date as absent', async () => {
    const { service } = serviceWith([], '2026-12-08');

    const result = await service.tracker(token, { from: '2026-12-07', to: '2026-12-08' });

    expect(result.days[0]).toMatchObject({ date: '2026-12-08', status: 'ABSENT', expected: true });
    expect(result.days[1]).toMatchObject({ date: '2026-12-07', status: 'OFF_DAY', expected: false });
    expect(result.totals.expectedDays).toBe(1);
  });

  it('keeps an open day out of the average duration', async () => {
    const { service } = serviceWith([row('2026-12-10', 'PRESENT', 480), row('2026-12-11', 'PRESENT', null)]);

    const result = await service.tracker(token, { from: '2026-12-10', to: '2026-12-11' });

    expect(result.totals.totalMinutes).toBe(480);
    expect(result.totals.averageMinutes).toBe(480);
  });

  it('stops the current streak at a broken working day', async () => {
    const { service } = serviceWith([
      row('2026-12-07', 'PRESENT', 480),
      row('2026-12-08', 'PRESENT', 480),
      row('2026-12-09', 'PRESENT', 480),
      row('2026-12-10', 'PRESENT', 480),
    ]);

    const result = await service.tracker(token, { from: '2026-12-07', to: '2026-12-11' });

    expect(result.streak).toEqual({ current: 0, longest: 4 });
  });

  it('answers zero, not NaN, on an empty period', async () => {
    const { service } = serviceWith([]);

    const result = await service.tracker(token, { from: '2026-12-12', to: '2026-12-12' });

    expect(result.totals.attendanceRate).toBe(0);
    expect(result.totals.punctualityRate).toBe(0);
    expect(result.totals.averageMinutes).toBe(0);
  });

  it('refuses an HRD admin and a missing employee row', async () => {
    const { service } = serviceWith([]);

    await expect(
      service.tracker({ ...token, role: 'HRD_ADMIN' }, { from: '2026-12-01', to: '2026-12-02' }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const orphan = new TrackerService({ query: vi.fn().mockResolvedValue([]) } as never);
    await expect(orphan.tracker(token, { from: '2026-12-01', to: '2026-12-02' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('refuses an inverted range and a span over a year', async () => {
    const { service } = serviceWith([]);

    await expect(
      service.tracker(token, { from: '2026-12-10', to: '2026-12-01' }),
    ).rejects.toMatchObject({ response: { message: ['Tanggal awal tidak boleh setelah tanggal akhir'] } });
    await expect(
      service.tracker(token, { from: '2025-01-01', to: '2026-12-31' }),
    ).rejects.toMatchObject({ response: { message: ['Rentang tanggal maksimal 366 hari'] } });
  });
});
