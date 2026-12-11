import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { currentMonthRange, jakartaDate } from '@app/common';
import { AttendanceService, ATTENDANCE_MESSAGES, ROW_COLUMNS, rowFromRaw } from '../attendance/attendance.service.js';
import { dateOnly, toAttendanceView } from '../attendance/attendance.mapper.js';
import { AttendanceListDto, AttendanceViewDto, DailySummaryDto } from '../attendance/dto/attendance-view.dto.js';
import { EmployeeDirectoryService } from '../attendance/employee-directory.service.js';
import { DailySummaryQueryDto, MonitoringFilterDto } from './dto/monitoring-filter.dto.js';

const DAY_MS = 86_400_000;

/** Whitelist: the sort key from the query never reaches the SQL text. */
const SORT_COLUMNS: Record<string, string> = {
  workDate: 'WORKDATE',
  checkInAt: 'CHECKINAT',
  status: 'STATUS',
};

/**
 * HRD monitoring, read-only by design: there is no write method in this class,
 * so no route can change an attendance row.
 */
@Injectable()
export class MonitoringService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly directory: EmployeeDirectoryService,
    private readonly attendanceService: AttendanceService,
  ) {}

  /** GET /api/attendance: filter on WORKDATE, never on the UTC instant. */
  async list(query: MonitoringFilterDto): Promise<AttendanceListDto> {
    const { from, to } = this.resolveRange(query.from, query.to);
    const { employeeId, status, sort, order, page, limit } = query;

    const params: unknown[] = [from, to];
    const where = [
      "WORKDATE BETWEEN TO_DATE(:1, 'YYYY-MM-DD') AND TO_DATE(:2, 'YYYY-MM-DD')",
    ];
    if (employeeId) {
      params.push(employeeId);
      where.push(`EMPLOYEEID = :${params.length}`);
    }
    if (status) {
      params.push(status);
      where.push(`STATUS = :${params.length}`);
    }
    const clause = where.join(' AND ');
    const column = SORT_COLUMNS[sort] ?? 'WORKDATE';
    const direction = order === 'asc' ? 'ASC' : 'DESC';
    const offset = (page - 1) * limit;

    const rows: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT ${ROW_COLUMNS}
         FROM ATTENDANCES
        WHERE ${clause}
        ORDER BY ${column} ${direction}
       OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY`,
      params,
    );
    const counted: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT COUNT(*) AS TOTAL FROM ATTENDANCES WHERE ${clause}`,
      params,
    );
    const total = Number(counted[0]?.TOTAL ?? 0);

    const people = await this.directory.employees(rows.map((row) => String(row.EMPLOYEEID)));
    const photos = await this.attendanceService.photosFor(rows.map((row) => String(row.ID)));

    return {
      data: rows.map((raw) =>
        toAttendanceView(rowFromRaw(raw), {
          workDate: String(raw.WORKDATE),
          employee: people.get(String(raw.EMPLOYEEID)) ?? null,
          photos: photos.get(String(raw.ID)) ?? [],
        }),
      ),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  /** GET /api/attendance/:id: the row, plus both photo references. */
  async detail(id: string): Promise<AttendanceViewDto> {
    const rows: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT ${ROW_COLUMNS} FROM ATTENDANCES WHERE ID = :1`,
      [id],
    );
    if (!rows[0]) throw new NotFoundException([ATTENDANCE_MESSAGES.notFound]);
    const row = rowFromRaw(rows[0]);
    return toAttendanceView(row, {
      workDate: dateOnly(row.workDate),
      employee: await this.directory.one(row.employeeId),
      photos: await this.attendanceService.photosOf(row.id),
    });
  }

  /**
   * GET /api/attendance/summary: ACTIVE employees only in the denominator, so
   * a new joiner counts as not checked in and the number never goes below
   * zero. Must agree with GET /api/attendance?from=d&to=d.
   */
  async summary(query: DailySummaryQueryDto = {}): Promise<DailySummaryDto> {
    const day = query.date ?? jakartaDate();

    const counted: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT
         COUNT(CASE WHEN STATUS = 'PRESENT' THEN 1 END) AS PRESENT,
         COUNT(CASE WHEN STATUS = 'LATE' THEN 1 END) AS LATE,
         COUNT(CASE WHEN CHECKOUTAT IS NOT NULL THEN 1 END) AS CHECKEDOUT
       FROM ATTENDANCES
       WHERE WORKDATE = TO_DATE(:1, 'YYYY-MM-DD')`,
      [day],
    );
    const headcount: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT COUNT(*) AS TOTAL FROM EMPLOYEES WHERE EMPLOYMENTSTATUS = 'ACTIVE'`,
    );

    const counts = counted[0] ?? {};
    const present = Number(counts.PRESENT ?? 0);
    const late = Number(counts.LATE ?? 0);
    const totalEmployees = Number(headcount[0]?.TOTAL ?? 0);

    return {
      date: day,
      present,
      late,
      checkedOut: Number(counts.CHECKEDOUT ?? 0),
      totalEmployees,
      notCheckedIn: Math.max(0, totalEmployees - present - late),
    };
  }

  private resolveRange(from?: string, to?: string): { from: string; to: string } {
    const month = currentMonthRange();
    const range = { from: from ?? month.from, to: to ?? from ?? month.to };
    const start = Date.parse(`${range.from}T00:00:00Z`);
    const end = Date.parse(`${range.to}T00:00:00Z`);
    if (Number.isNaN(start) || Number.isNaN(end) || start > end) {
      throw new BadRequestException([ATTENDANCE_MESSAGES.invalidRange]);
    }
    if ((end - start) / DAY_MS > 366) {
      throw new BadRequestException([ATTENDANCE_MESSAGES.rangeTooLong]);
    }
    return range;
  }
}
