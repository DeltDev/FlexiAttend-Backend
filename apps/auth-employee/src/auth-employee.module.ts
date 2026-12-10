import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { AuthEmployeeController } from './auth-employee.controller.js';
import { AuthEmployeeService } from './auth-employee.service.js';
import { HealthController } from './health/health.controller.js';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from './auth/auth.module.js';

@Module({
  imports: [TerminusModule, DatabaseModule, AuthModule],
  controllers: [AuthEmployeeController, HealthController],
  providers: [AuthEmployeeService],
})
export class AuthEmployeeModule {}
