import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PositionEntity } from './position.entity.js';
import { UserEntity } from './user.entity.js';

export type EmploymentStatus = 'ACTIVE' | 'INACTIVE';

/** HR profile of a staff member; one-to-one with the login account. */
@Entity({ name: 'EMPLOYEES' })
export class EmployeeEntity {
  @PrimaryColumn({ name: 'ID', type: 'varchar', length: 36 })
  id!: string;

  @Column({ name: 'USERID', type: 'varchar', length: 36, unique: true })
  userId!: string;

  @Column({ name: 'FULLNAME', type: 'varchar', length: 120 })
  fullName!: string;

  @Column({ name: 'POSITIONID', type: 'varchar', length: 36 })
  positionId!: string;

  @Column({ name: 'JOINEDAT', type: 'date' })
  joinedAt!: Date;

  @Column({ name: 'PHONE', type: 'varchar', length: 20, nullable: true })
  phone!: string | null;

  @Column({ name: 'EMPLOYMENTSTATUS', type: 'varchar', length: 20, default: 'ACTIVE' })
  employmentStatus!: EmploymentStatus;

  @CreateDateColumn({ name: 'CREATEDAT', type: 'timestamp' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'UPDATEDAT', type: 'timestamp' })
  updatedAt!: Date;

  @OneToOne(() => UserEntity)
  @JoinColumn({ name: 'USERID', referencedColumnName: 'id' })
  user?: UserEntity;

  @ManyToOne(() => PositionEntity)
  @JoinColumn({ name: 'POSITIONID', referencedColumnName: 'id' })
  position?: PositionEntity;
}
