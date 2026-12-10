import { Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

export type UserRole = 'EMPLOYEE' | 'HRD_ADMIN';

/**
 * One login identity per person: e-mail, a bcrypt hash and the role the
 * guards read. passwordHash and isActive never leave the server.
 */
@Entity({ name: 'USERS' })
export class UserEntity {
  @PrimaryColumn({ name: 'ID', type: 'varchar', length: 36 })
  id!: string;

  @Column({ name: 'EMAIL', type: 'varchar', length: 150, unique: true })
  email!: string;

  @Column({ name: 'PASSWORDHASH', type: 'varchar', length: 255 })
  passwordHash!: string;

  @Column({ name: 'ROLE', type: 'varchar', length: 20 })
  role!: UserRole;

  /** 1 = active, 0 = deactivated; blocks login but keeps history (FR-E5). */
  @Column({ name: 'ISACTIVE', type: 'number', precision: 1, default: 1 })
  isActive!: number;

  @Column({ name: 'LASTLOGINAT', type: 'timestamp', nullable: true })
  lastLoginAt!: Date | null;

  @CreateDateColumn({ name: 'CREATEDAT', type: 'timestamp' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'UPDATEDAT', type: 'timestamp' })
  updatedAt!: Date;

  // The profile is reached from EmployeeEntity; this side stays free of the
  // reverse relation so the two files do not import each other.
}
