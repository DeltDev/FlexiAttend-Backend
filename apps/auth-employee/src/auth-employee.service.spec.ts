import { AuthEmployeeService } from './auth-employee.service.js';

describe('AuthEmployeeService', () => {
  it('is defined', () => {
    expect(new AuthEmployeeService()).toBeDefined();
  });

  it('returns "Hello World!" from getHello', () => {
    expect(new AuthEmployeeService().getHello()).toBe('Hello World!');
  });
});
