import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TerminusModule } from '@nestjs/terminus';
import { CommonModule, JwtAuthGuard, RolesGuard } from '@app/common';
import { AuthEmployeeController } from './auth-employee.controller.js';
import { AuthEmployeeService } from './auth-employee.service.js';
import { HealthController } from './health/health.controller.js';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from './auth/auth.module.js';
import { EmployeesModule } from './employees/employees.module.js';

@Module({
  imports: [TerminusModule, DatabaseModule, CommonModule, AuthModule, EmployeesModule],
  controllers: [AuthEmployeeController, HealthController],
  providers: [
    AuthEmployeeService,
    // Order matters: authenticate first, then check the role (US-2.3).
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AuthEmployeeModule {}
