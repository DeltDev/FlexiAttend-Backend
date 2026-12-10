import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { AttendanceController } from './attendance.controller.js';
import { AttendanceService } from './attendance.service.js';
import { HealthController } from './health/health.controller.js';

@Module({
  imports: [TerminusModule],
  controllers: [AttendanceController, HealthController],
  providers: [AttendanceService],
})
export class AttendanceModule {}
