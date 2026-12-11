import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmployeeEntity } from '../entities/employee.entity.js';
import { PositionEntity } from '../entities/position.entity.js';
import { EmployeesController } from './employees.controller.js';
import { EmployeesService } from './employees.service.js';
import { PositionsController } from '../positions/positions.controller.js';
import { PositionsService } from '../positions/positions.service.js';

/** Employee master data plus the read-only positions route. */
@Module({
  imports: [TypeOrmModule.forFeature([EmployeeEntity, PositionEntity])],
  controllers: [EmployeesController, PositionsController],
  providers: [EmployeesService, PositionsService],
  exports: [EmployeesService],
})
export class EmployeesModule {}
