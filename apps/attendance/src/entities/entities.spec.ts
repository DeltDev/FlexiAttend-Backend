import 'reflect-metadata';
import { getMetadataArgsStorage } from 'typeorm';
import { AttendancePhotoEntity } from './attendance-photo.entity.js';
import { AttendanceEntity } from './attendance.entity.js';

const storage = getMetadataArgsStorage();

function tableName(target: unknown): string | undefined {
  return storage.tables.find((table) => table.target === target)?.name;
}

function columnNames(target: unknown): string[] {
  return storage.columns
    .filter((column) => column.target === target)
    .map((column) => String(column.options.name ?? column.propertyName).toUpperCase());
}

describe('attendance entities map to the designed schema', () => {
  it('uses the table names from the ERD', () => {
    expect(tableName(AttendanceEntity)).toBe('ATTENDANCES');
    expect(tableName(AttendancePhotoEntity)).toBe('ATTENDANCE_PHOTOS');
  });

  it('maps the columns the migrations create', () => {
    expect(columnNames(AttendanceEntity)).toEqual(
      expect.arrayContaining([
        'EMPLOYEEID',
        'WORKDATE',
        'CHECKINAT',
        'CHECKOUTAT',
        'DURATIONMINUTES',
        'STATUS',
        'NOTE',
      ]),
    );
    expect(columnNames(AttendancePhotoEntity)).toEqual(
      expect.arrayContaining(['ATTENDANCEID', 'KIND', 'STORAGEKEY', 'MIMETYPE', 'SIZEBYTES']),
    );
  });
});
