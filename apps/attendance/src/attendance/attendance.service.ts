import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { jakartaDate } from '@app/common';
import type { JwtPayload } from '@app/common';
import { AttendanceEntity } from '../entities/attendance.entity.js';
import { AttendancePhotoEntity } from '../entities/attendance-photo.entity.js';
import { StorageService } from '../storage/storage.service.js';
import { toAttendanceView, toPhotoView } from './attendance.mapper.js';
import { AttendanceViewDto, PhotoViewDto } from './dto/attendance-view.dto.js';
import { EmployeeDirectoryService } from './employee-directory.service.js';

export const ATTENDANCE_MESSAGES = {
  notLinked: 'Akun ini tidak terhubung ke data karyawan',
} as const;

/**
 * Attendances and their photos. The employee is always the token subject,
 * never a query parameter, and both timestamps come from the server clock.
 */
@Injectable()
export class AttendanceService {
  constructor(
    @InjectRepository(AttendanceEntity) private readonly attendance: Repository<AttendanceEntity>,
    @InjectRepository(AttendancePhotoEntity) private readonly photos: Repository<AttendancePhotoEntity>,
    private readonly dataSource: DataSource,
    private readonly storage: StorageService,
    private readonly directory: EmployeeDirectoryService,
  ) {}

  /** GET /api/attendance/today. No row is a valid answer, not a 404. */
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
