import type { AttendancePhotoEntity } from '../entities/attendance-photo.entity.js';
import {
  AttendanceViewDto,
  EmployeeLiteDto,
  PhotoViewDto,
} from './dto/attendance-view.dto.js';

/**
 * The columns the view needs. A plain shape, not the entity class, so a row
 * that was spread after an UPDATE (and lost its getters) still fits.
 */
export interface AttendanceRow {
  id: string;
  employeeId: string;
  workDate: Date | string;
  checkInAt: Date | string;
  checkOutAt: Date | string | null;
  durationMinutes: number | null;
  status: 'PRESENT' | 'LATE';
  note: string | null;
}

/** `date` columns come back as a string or a Date, depending on the driver.
 * The attendance service selects TO_CHAR(WORKDATE, 'YYYY-MM-DD'), so the
 * value is already the stored calendar day. A JS Date at UTC midnight must
 * be read with UTC getters: local getters shift it back one day in UTC+7. */
export function dateOnly(value: Date | string): string {
  if (typeof value === 'string') return value.slice(0, 10);
  const d = new Date(value);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function toPhotoView(photo: AttendancePhotoEntity): PhotoViewDto {
  return {
    kind: photo.kind,
    // The bytes need the bearer header, so the client fetches this URL as a blob.
    url: `/api/attendance/${photo.attendanceId}/photos/${photo.kind}`,
    mimeType: photo.mimeType,
    sizeBytes: Number(photo.sizeBytes),
  };
}

/**
 * The state machine is derived, never stored: no row means NOT_CHECKED_IN,
 * a row without a check-out means CHECKED_IN, and both timestamps mean
 * COMPLETED.
 */
export function toAttendanceView(
  row: AttendanceRow | null,
  options: {
    workDate: string;
    employee?: EmployeeLiteDto | null;
    photos?: PhotoViewDto[];
  },
): AttendanceViewDto {
  const photos = options.photos ?? [];
  if (!row) {
    return {
      id: null,
      employeeId: null,
      employee: options.employee ?? null,
      workDate: options.workDate,
      checkInAt: null,
      checkOutAt: null,
      durationMinutes: null,
      status: null,
      note: null,
      state: 'NOT_CHECKED_IN',
      photos,
    };
  }

  return {
    id: row.id,
    employeeId: row.employeeId,
    employee: options.employee ?? null,
    workDate: dateOnly(row.workDate),
    checkInAt: new Date(row.checkInAt).toISOString(),
    checkOutAt: row.checkOutAt ? new Date(row.checkOutAt).toISOString() : null,
    durationMinutes: row.durationMinutes === null ? null : Number(row.durationMinutes),
    status: row.status,
    note: row.note,
    state: row.checkOutAt ? 'COMPLETED' : 'CHECKED_IN',
    photos,
  };
}
