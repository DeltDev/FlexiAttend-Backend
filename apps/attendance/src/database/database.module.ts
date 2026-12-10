import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AttendancePhotoEntity } from '../entities/attendance-photo.entity.js';
import { AttendanceEntity } from '../entities/attendance.entity.js';

const entities = [AttendanceEntity, AttendancePhotoEntity];

/**
 * This service owns attendances and attendance_photos. It stores an employeeId
 * reference and never writes users or employees (see system design, R2).
 */
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'oracle' as const,
        username: process.env.DB_USER ?? 'dexa',
        password: process.env.DB_PASSWORD ?? 'DexaPass2026',
        connectString: `${process.env.DB_HOST ?? 'localhost'}:${process.env.DB_PORT ?? '1521'}/${process.env.DB_SERVICE_NAME ?? 'FREEPDB1'}`,
        entities,
        synchronize: false,
      }),
    }),
    TypeOrmModule.forFeature(entities),
  ],
})
export class DatabaseModule {}
