import { Test, TestingModule } from '@nestjs/testing';
import { AuthEmployeeController } from './auth-employee.controller.js';
import { AuthEmployeeService } from './auth-employee.service.js';

describe('AuthEmployeeController', () => {
  let authEmployeeController: AuthEmployeeController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AuthEmployeeController],
      providers: [AuthEmployeeService],
    }).compile();

    authEmployeeController = app.get<AuthEmployeeController>(AuthEmployeeController);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(authEmployeeController.getHello()).toBe('Hello World!');
    });
  });
});
