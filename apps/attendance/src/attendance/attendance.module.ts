import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AttendanceEntity } from '../entities/attendance.entity.js';
import { AttendancePhotoEntity } from '../entities/attendance-photo.entity.js';
import { StorageService } from '../storage/storage.service.js';
import { AttendanceController } from './attendance.controller.js';
import { AttendancePhotosController } from './attendance-photos.controller.js';
import { AttendanceService } from './attendance.service.js';
import { EmployeeDirectoryService } from './employee-directory.service.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([AttendanceEntity, AttendancePhotoEntity]),
    NotificationsModule,
  ],
  controllers: [AttendanceController, AttendancePhotosController],
  providers: [AttendanceService, EmployeeDirectoryService, StorageService],
  exports: [AttendanceService, EmployeeDirectoryService],
})
export class AttendanceModule {}
