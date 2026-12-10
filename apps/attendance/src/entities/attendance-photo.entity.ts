import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

export type PhotoKind = 'CHECK_IN' | 'CHECK_OUT';

/** Photo evidence. Bytes stay in storage; only the key lives in Oracle. */
@Entity({ name: 'ATTENDANCE_PHOTOS' })
export class AttendancePhotoEntity {
  @PrimaryColumn({ name: 'ID', type: 'varchar', length: 36 })
  id!: string;

  @Column({ name: 'ATTENDANCEID', type: 'varchar', length: 36 })
  attendanceId!: string;

  @Column({ name: 'KIND', type: 'varchar', length: 10 })
  kind!: PhotoKind;

  @Column({ name: 'STORAGEKEY', type: 'varchar', length: 255 })
  storageKey!: string;

  @Column({ name: 'MIMETYPE', type: 'varchar', length: 60 })
  mimeType!: string;

  @Column({ name: 'SIZEBYTES', type: 'number', precision: 10 })
  sizeBytes!: number;

  @CreateDateColumn({ name: 'UPLOADEDAT', type: 'timestamp' })
  uploadedAt!: Date;

  // attendances.id is referenced by the column alone; the relation is not
  // declared so the two entity files do not import each other.
}
