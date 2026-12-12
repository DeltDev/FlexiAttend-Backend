import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import {
  checkInOpens,
  checkInWindow,
  currentMonthRange,
  jakartaClock,
  jakartaDate,
  isBeforeWorkEnd,
  isLate,
  workEnd,
  workStart,
} from '@app/common';
import type { JwtPayload } from '@app/common';
import { AttendanceEntity } from '../entities/attendance.entity.js';
import { AttendancePhotoEntity } from '../entities/attendance-photo.entity.js';
import { assertImage, type UploadFile } from '../storage/photo-validation.js';
import { StorageService } from '../storage/storage.service.js';
import { toAttendanceView, toPhotoView } from './attendance.mapper.js';
import {
  AttendanceListDto,
  AttendanceViewDto,
  PhotoViewDto,
} from './dto/attendance-view.dto.js';
import { HistoryRangeDto } from './dto/history-range.dto.js';
import { EmployeeDirectoryService } from './employee-directory.service.js';
import {
  NotificationsService,
  type CreateNotificationInput,
} from '../notifications/notifications.service.js';

export const ATTENDANCE_MESSAGES = {
  notLinked: 'Akun ini tidak terhubung ke data karyawan',
  alreadyCheckedIn: 'Anda sudah check-in hari ini',
  notCheckedIn: 'Anda belum check-in hari ini',
  alreadyCheckedOut: 'Anda sudah check-out hari ini',
  tooEarlyToCheckOut: `Check-out baru dapat dilakukan pukul ${workEnd()} WIB`,
  beforeCheckIn: `Check-in baru dibuka pukul ${checkInOpens()} WIB`,
  afterCheckIn: `Check-in sudah ditutup pukul ${workStart()} WIB`,
  outsideCheckInWindow: `Check-in hanya dapat dilakukan pukul ${checkInOpens()}-${workStart()} WIB`,
  notFound: 'Data absensi tidak ditemukan',
  photoNotFound: 'Foto tidak ditemukan',
  invalidRange: 'Rentang tanggal tidak valid',
  rangeTooLong: 'Rentang tanggal maksimal 366 hari',
} as const;

const DAY_MS = 86_400_000;

/** Shared select list: WORKDATE as text, so no Oracle DATE reaches the app. */
export const ROW_COLUMNS = `ID, EMPLOYEEID, TO_CHAR(WORKDATE, 'YYYY-MM-DD') AS WORKDATE,
              CHECKINAT, CHECKOUTAT, DURATIONMINUTES, STATUS, NOTE`;

@Injectable()
export class AttendanceService {
  private readonly logger = new Logger(AttendanceService.name);

  constructor(
    @InjectRepository(AttendanceEntity) private readonly attendance: Repository<AttendanceEntity>,
    @InjectRepository(AttendancePhotoEntity) private readonly photos: Repository<AttendancePhotoEntity>,
    private readonly dataSource: DataSource,
    private readonly storage: StorageService,
    private readonly directory: EmployeeDirectoryService,
    private readonly notifications: NotificationsService,
  ) {}

  async today(user: JwtPayload): Promise<AttendanceViewDto> {
    const employeeId = requireEmployee(user);
    const workDate = jakartaDate();
    // Raw TO_DATE bind: TypeORM sends a JS Date for the Oracle DATE column,
    // which shifted the day and missed today's row in the live test.
    const rows: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT ${ROW_COLUMNS}
         FROM ATTENDANCES
        WHERE EMPLOYEEID = :1
          AND WORKDATE = TO_DATE(:2, 'YYYY-MM-DD')`,
      [employeeId, workDate],
    );
    const row = rows[0] ? rowFromRaw(rows[0]) : null;
    return toAttendanceView(row, {
      workDate,
      employee: await this.directory.one(employeeId),
      photos: row ? await this.photosOf(row.id) : [],
    });
  }

  /** POST /api/attendance/check-in: photo required, status from the clock. */
  async checkIn(
    user: JwtPayload,
    file: UploadFile | undefined,
    note?: string,
  ): Promise<AttendanceViewDto> {
    const employeeId = requireEmployee(user);
    assertImage(file);

    // The window is checked before the bytes are written, so an early or a
    // late request leaves no file and no row behind.
    const window = checkInWindow();
    if (window === 'BEFORE_OPEN') throw new ConflictException([ATTENDANCE_MESSAGES.beforeCheckIn]);
    if (window === 'AFTER_CLOSE') throw new ConflictException([ATTENDANCE_MESSAGES.afterCheckIn]);

    const workDate = jakartaDate();
    const now = new Date();
    // Bytes first: the row cannot point at a file that failed to save.
    const saved = await this.storage.save(employeeId, workDate, file!);

    try {
      const row = await this.dataSource.transaction(async (manager) => {
        const created = manager.create(AttendanceEntity, {
          id: randomUUID(),
          employeeId,
          workDate: new Date(`${workDate}T00:00:00Z`),
          checkInAt: now,
          checkOutAt: null,
          durationMinutes: null,
          status: isLate(now) ? 'LATE' : 'PRESENT',
          note: note?.trim() || null,
        });
        // UQ_attendances_employee_date makes a second check-in a conflict.
        await manager.save(created);

        await manager.save(
          manager.create(AttendancePhotoEntity, {
            id: randomUUID(),
            attendanceId: created.id,
            kind: 'CHECK_IN',
            storageKey: saved.key,
            mimeType: file!.mimetype,
            sizeBytes: saved.size,
          }),
        );
        return created;
      });

      // The row is committed now, so the confirmation can be written and
      // pushed. A failure here must not undo a good check-in.
      await this.notify(user.sub, {
        type: 'CHECK_IN_CONFIRMED',
        dedupeKey: `checkin:${row.id}`,
        title: 'Absen masuk tercatat',
        body: `Kamu tercatat masuk pukul ${jakartaClock(now)} WIB.`,
        payload: {
          attendanceId: row.id,
          status: row.status,
          checkInAt: new Date(now).toISOString(),
        },
      });

      return toAttendanceView(row, {
        workDate,
        employee: await this.directory.one(employeeId),
        photos: await this.photosOf(row.id),
      });
    } catch (error) {
      await this.storage.remove(saved.key); // no orphan file
      if (String(error).includes('ORA-00001') || String(error).includes('unique constraint')) {
        throw new ConflictException([ATTENDANCE_MESSAGES.alreadyCheckedIn]);
      }
      throw error;
    }
  }

  /** GET /api/attendance/me: the range is the only input, the id is the token. */
  async myHistory(user: JwtPayload, query: HistoryRangeDto): Promise<AttendanceListDto> {
    const employeeId = requireEmployee(user);
    const { from, to } = this.resolveRange(query.from, query.to);
    const { page, limit } = query;
    // Raw binds again: a JS Date bind missed the row in the live test, so
    // TO_DATE keeps the calendar day exactly as the client sent it.
    const offset = (page - 1) * limit;
    const rows: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT ${ROW_COLUMNS}
         FROM ATTENDANCES
        WHERE EMPLOYEEID = :1
          AND WORKDATE BETWEEN TO_DATE(:2, 'YYYY-MM-DD') AND TO_DATE(:3, 'YYYY-MM-DD')
        ORDER BY WORKDATE DESC
       OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY`,
      [employeeId, from, to],
    );
    const counted: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT COUNT(*) AS TOTAL
         FROM ATTENDANCES
        WHERE EMPLOYEEID = :1
          AND WORKDATE BETWEEN TO_DATE(:2, 'YYYY-MM-DD') AND TO_DATE(:3, 'YYYY-MM-DD')`,
      [employeeId, from, to],
    );
    const total = Number(counted[0]?.TOTAL ?? 0);

    const employee = await this.directory.one(employeeId);
    const photosByAttendance = await this.photosFor(rows.map((row) => String(row.ID)));

    return {
      data: rows.map((raw) =>
        toAttendanceView(rowFromRaw(raw), {
          workDate: String(raw.WORKDATE),
          employee,
          photos: photosByAttendance.get(String(raw.ID)) ?? [],
        }),
      ),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  /** Photo metadata for many rows in one query, grouped by attendance id. */
  async photosFor(ids: string[]): Promise<Map<string, PhotoViewDto[]>> {
    const grouped = new Map<string, PhotoViewDto[]>();
    if (ids.length === 0) return grouped;
    const rows = await this.photos.find({
      where: { attendanceId: In(ids) },
      order: { kind: 'ASC' },
    });
    for (const row of rows) {
      const list = grouped.get(row.attendanceId) ?? [];
      list.push(toPhotoView(row));
      grouped.set(row.attendanceId, list);
    }
    return grouped;
  }

  /** GET /api/attendance/:id/photos/:kind: HRD any, employee own only. */
  async photoFile(
    attendanceId: string,
    kind: 'CHECK_IN' | 'CHECK_OUT',
    user: JwtPayload,
  ): Promise<{ path: string; mimeType: string }> {
    const row = await this.attendance.findOneBy({ id: attendanceId });
    if (!row) throw new NotFoundException([ATTENDANCE_MESSAGES.notFound]);
    if (user.role !== 'HRD_ADMIN' && row.employeeId !== user.employeeId) {
      throw new ForbiddenException(['Anda tidak memiliki akses untuk aksi ini']);
    }

    const photo = await this.photos.findOneBy({ attendanceId, kind });
    if (!photo) throw new NotFoundException([ATTENDANCE_MESSAGES.photoNotFound]);

    const path = this.storage.resolveKey(photo.storageKey);
    if (!existsSync(path)) throw new NotFoundException([ATTENDANCE_MESSAGES.photoNotFound]);
    return { path, mimeType: photo.mimeType };
  }

  /** Defaults to this month; refuses an inverted range and a span over a year. */
  private resolveRange(from?: string, to?: string): { from: string; to: string } {
    const month = currentMonthRange();
    const range = { from: from ?? month.from, to: to ?? month.to };
    const start = Date.parse(`${range.from}T00:00:00Z`);
    const end = Date.parse(`${range.to}T00:00:00Z`);
    if (Number.isNaN(start) || Number.isNaN(end)) {
      throw new BadRequestException([ATTENDANCE_MESSAGES.invalidRange]);
    }
    if (start > end) throw new BadRequestException([ATTENDANCE_MESSAGES.invalidRange]);
    if ((end - start) / DAY_MS > 366) {
      throw new BadRequestException([ATTENDANCE_MESSAGES.rangeTooLong]);
    }
    return range;
  }

  /** Photo metadata for one attendance. Public: the monitoring detail reuses it. */
  async photosOf(attendanceId: string): Promise<PhotoViewDto[]> {
    return (await this.photosFor([attendanceId])).get(attendanceId) ?? [];
  }

  async checkOut(user: JwtPayload, file: UploadFile | undefined): Promise<AttendanceViewDto> {
    const employeeId = requireEmployee(user);
    if (file) assertImage(file);
    const workDate = jakartaDate();
    const now = new Date();
    if (isBeforeWorkEnd(now)) {
      throw new ConflictException([ATTENDANCE_MESSAGES.tooEarlyToCheckOut]);
    }

    // Same raw TO_DATE bind as today(): a JS Date bind missed the row live.
    const rows: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT ${ROW_COLUMNS}
         FROM ATTENDANCES
        WHERE EMPLOYEEID = :1
          AND WORKDATE = TO_DATE(:2, 'YYYY-MM-DD')`,
      [employeeId, workDate],
    );
    if (!rows[0]) throw new ConflictException([ATTENDANCE_MESSAGES.notCheckedIn]);
    const row = rowFromRaw(rows[0]);
    if (row.checkOutAt) throw new ConflictException([ATTENDANCE_MESSAGES.alreadyCheckedOut]);

    const minutes = Math.max(
      0,
      Math.round((now.getTime() - new Date(row.checkInAt).getTime()) / 60_000),
    );

    // Bytes first, then one conditional UPDATE: if the update loses the
    // race, the saved file is removed and the row stays untouched.
    const saved = file ? await this.storage.save(employeeId, workDate, file) : null;
    try {
      const result: unknown = await this.dataSource.query(
        `UPDATE ATTENDANCES
            SET CHECKOUTAT = :1, DURATIONMINUTES = :2, UPDATEDAT = :3
          WHERE ID = :4 AND CHECKOUTAT IS NULL`,
        [now, minutes, now, row.id],
      );
      // TypeORM query() returns raw.rowsAffected itself for an UPDATE;
      // reading .rowsAffected off that number made a good update look
      // like a lost race and deleted the saved photo.
      const affected = Number(result);
      if (affected === 0) throw new ConflictException([ATTENDANCE_MESSAGES.alreadyCheckedOut]);

      if (saved) {
        await this.photos.save(
          this.photos.create({
            id: randomUUID(),
            attendanceId: row.id,
            kind: 'CHECK_OUT',
            storageKey: saved.key,
            mimeType: file!.mimetype,
            sizeBytes: saved.size,
          }),
        );
      }
    } catch (error) {
      if (saved) await this.storage.remove(saved.key); // no orphan file
      throw error;
    }

    await this.notify(user.sub, {
      type: 'CHECK_OUT_CONFIRMED',
      dedupeKey: `checkout:${row.id}`,
      title: 'Absen keluar tercatat',
      body: `Kamu tercatat keluar pukul ${jakartaClock(now)} WIB. Durasi kerja ${minutes} menit.`,
      payload: { attendanceId: row.id, durationMinutes: minutes },
    });

    return toAttendanceView(
      { ...row, checkOutAt: now, durationMinutes: minutes },
      { workDate, employee: await this.directory.one(employeeId), photos: await this.photosOf(row.id) },
    );
  }

  /** Best effort, after the commit: a bell row never undoes a good request. */
  private async notify(
    userId: string,
    input: Omit<CreateNotificationInput, 'userId'>,
  ): Promise<void> {
    try {
      await this.notifications.create({ userId, ...input });
    } catch (error) {
      this.logger.warn(`notification not written: ${String(error)}`);
    }
  }
}

/** One raw Oracle row to the plain shape the mapper takes. */
export function rowFromRaw(raw: Record<string, unknown>): {
  id: string;
  employeeId: string;
  workDate: string;
  checkInAt: Date | string;
  checkOutAt: Date | string | null;
  durationMinutes: number | null;
  status: 'PRESENT' | 'LATE';
  note: string | null;
} {
  return {
    id: String(raw.ID),
    employeeId: String(raw.EMPLOYEEID),
    workDate: String(raw.WORKDATE),
    checkInAt: raw.CHECKINAT as Date | string,
    checkOutAt: (raw.CHECKOUTAT as Date | string | null) ?? null,
    durationMinutes:
      raw.DURATIONMINUTES === null || raw.DURATIONMINUTES === undefined
        ? null
        : Number(raw.DURATIONMINUTES),
    status: String(raw.STATUS) as 'PRESENT' | 'LATE',
    note: (raw.NOTE as string | null) ?? null,
  };
}

function requireEmployee(user: JwtPayload): string {
  if (!user.employeeId) {
    throw new ForbiddenException([ATTENDANCE_MESSAGES.notLinked]);
  }
  return user.employeeId;
}
