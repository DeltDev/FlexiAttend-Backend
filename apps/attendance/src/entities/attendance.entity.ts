import { Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

export type AttendanceStatus = 'PRESENT' | 'LATE';

/**
 * One row per employee per work date. workDate is the Asia/Jakarta calendar
 * day, the timestamps are UTC instants (NFR-C2). The service stores the
 * employeeId only: this app never writes users or employees.
 */
@Entity({ name: 'ATTENDANCES' })
export class AttendanceEntity {
  @PrimaryColumn({ name: 'ID', type: 'varchar', length: 36 })
  id!: string;

  @Column({ name: 'EMPLOYEEID', type: 'varchar', length: 36 })
  employeeId!: string;

  @Column({ name: 'WORKDATE', type: 'date' })
  workDate!: Date;

  @Column({ name: 'CHECKINAT', type: 'timestamp' })
  checkInAt!: Date;

  @Column({ name: 'CHECKOUTAT', type: 'timestamp', nullable: true })
  checkOutAt!: Date | null;

  @Column({ name: 'DURATIONMINUTES', type: 'number', precision: 5, nullable: true })
  durationMinutes!: number | null;

  @Column({ name: 'STATUS', type: 'varchar', length: 10 })
  status!: AttendanceStatus;

  @Column({ name: 'NOTE', type: 'varchar', length: 255, nullable: true })
  note!: string | null;

  @CreateDateColumn({ name: 'CREATEDAT', type: 'timestamp' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'UPDATEDAT', type: 'timestamp' })
  updatedAt!: Date;

  // Photos carry attendanceId; the reverse relation is not declared so the
  // two files do not import each other.

  /** "completed" is derived, never stored (see state machine). */
  get isCompleted(): boolean {
    return this.checkOutAt !== null && this.checkOutAt !== undefined;
  }
}
