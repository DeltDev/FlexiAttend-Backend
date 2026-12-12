import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TerminusModule } from '@nestjs/terminus';
import { CommonModule, JwtAuthGuard, RolesGuard } from '@app/common';
import { AttendanceModule as AttendanceFeatureModule } from './attendance/attendance.module.js';
import { MonitoringModule } from './monitoring/monitoring.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { TrackerModule } from './tracker/tracker.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthController } from './health/health.controller.js';

@Module({
  imports: [
    TerminusModule,
    DatabaseModule,
    CommonModule,
    AttendanceFeatureModule,
    NotificationsModule,
    // Before MonitoringModule: /attendance/tracker must be registered before
    // /attendance/:id, or "tracker" is read as an id.
    TrackerModule,
    MonitoringModule,
  ],
  controllers: [HealthController],
  providers: [
    // Order matters: authenticate first, then check the role.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AttendanceModule {}
