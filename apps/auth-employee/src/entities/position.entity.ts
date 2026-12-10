import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Reference data for the employee form (FR-E7). */
@Entity({ name: 'POSITIONS' })
export class PositionEntity {
  @PrimaryColumn({ name: 'ID', type: 'varchar', length: 36 })
  id!: string;

  @Column({ name: 'CODE', type: 'varchar', length: 20, unique: true })
  code!: string;

  @Column({ name: 'NAME', type: 'varchar', length: 80 })
  name!: string;

  // Employees point at this row; the reverse relation is not declared so the
  // two files do not import each other.
}
