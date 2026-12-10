import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TerminusModule } from '@nestjs/terminus';
import { CommonModule, JwtAuthGuard, RolesGuard } from '@app/common';
import { AttendanceController } from './attendance.controller.js';
import { AttendanceService } from './attendance.service.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthController } from './health/health.controller.js';

@Module({
  imports: [TerminusModule, DatabaseModule, CommonModule],
  controllers: [AttendanceController, HealthController],
  providers: [
    AttendanceService,
    // Order matters: authenticate first, then check the role (US-2.3).
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AttendanceModule {}
