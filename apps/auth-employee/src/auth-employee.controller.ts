import { Controller, Get } from '@nestjs/common';
import { AuthEmployeeService } from './auth-employee.service.js';

@Controller()
export class AuthEmployeeController {
  constructor(private readonly authEmployeeService: AuthEmployeeService) {}

  @Get()
  getHello(): string {
    return this.authEmployeeService.getHello();
  }
}
