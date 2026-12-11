import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { jakartaDate, isLate } from '@app/common';
import type { JwtPayload } from '@app/common';
import { AttendanceEntity } from '../entities/attendance.entity.js';
import { AttendancePhotoEntity } from '../entities/attendance-photo.entity.js';
import { assertImage, type UploadFile } from '../storage/photo-validation.js';
import { StorageService } from '../storage/storage.service.js';
import { toAttendanceView, toPhotoView } from './attendance.mapper.js';
import { AttendanceViewDto, PhotoViewDto } from './dto/attendance-view.dto.js';
import { EmployeeDirectoryService } from './employee-directory.service.js';

export const ATTENDANCE_MESSAGES = {
  notLinked: 'Akun ini tidak terhubung ke data karyawan',
  alreadyCheckedIn: 'Anda sudah check-in hari ini',
} as const;


@Injectable()
export class AttendanceService {
  constructor(
    @InjectRepository(AttendanceEntity) private readonly attendance: Repository<AttendanceEntity>,
    @InjectRepository(AttendancePhotoEntity) private readonly photos: Repository<AttendancePhotoEntity>,
    private readonly dataSource: DataSource,
    private readonly storage: StorageService,
    private readonly directory: EmployeeDirectoryService,
  ) {}

  async today(user: JwtPayload): Promise<AttendanceViewDto> {
    const employeeId = requireEmployee(user);
    const workDate = jakartaDate();
    // Raw TO_DATE bind: TypeORM sends a JS Date for the Oracle DATE column,
    // which shifted the day and missed today's row in the live test.
    const rows: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT ID, EMPLOYEEID, TO_CHAR(WORKDATE, 'YYYY-MM-DD') AS WORKDATE, CHECKINAT, CHECKOUTAT,
              DURATIONMINUTES, STATUS, NOTE
         FROM ATTENDANCES
        WHERE EMPLOYEEID = :1
          AND WORKDATE = TO_DATE(:2, 'YYYY-MM-DD')`,
      [employeeId, workDate],
    );
    const raw = rows[0];
    const row = raw
      ? {
          id: String(raw.ID),
          employeeId: String(raw.EMPLOYEEID),
          workDate: raw.WORKDATE as Date | string,
          checkInAt: raw.CHECKINAT as Date | string,
          checkOutAt: (raw.CHECKOUTAT as Date | string | null) ?? null,
          durationMinutes:
            raw.DURATIONMINUTES === null || raw.DURATIONMINUTES === undefined
              ? null
              : Number(raw.DURATIONMINUTES),
          status: String(raw.STATUS) as 'PRESENT' | 'LATE',
          note: (raw.NOTE as string | null) ?? null,
        }
      : null;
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

    const workDate = jakartaDate();
    // Bytes first: the row cannot point at a file that failed to save.
    const saved = await this.storage.save(employeeId, workDate, file!);

    try {
      const row = await this.dataSource.transaction(async (manager) => {
        const now = new Date();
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

  /** Photo metadata for one attendance. Public: the monitoring detail reuses it. */
  async photosOf(attendanceId: string): Promise<PhotoViewDto[]> {
    const rows = await this.photos.find({
      where: { attendanceId },
      order: { kind: 'ASC' },
    });
    return rows.map(toPhotoView);
  }
}

function requireEmployee(user: JwtPayload): string {
  if (!user.employeeId) {
    throw new ForbiddenException([ATTENDANCE_MESSAGES.notLinked]);
  }
  return user.employeeId;
}
