import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TerminusModule } from '@nestjs/terminus';
import { CommonModule, JwtAuthGuard, RolesGuard } from '@app/common';
import { AttendanceModule as AttendanceFeatureModule } from './attendance/attendance.module.js';
import { MonitoringModule } from './monitoring/monitoring.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthController } from './health/health.controller.js';

@Module({
  imports: [
    TerminusModule,
    DatabaseModule,
    CommonModule,
    AttendanceFeatureModule,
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
