import { AttendanceService } from './attendance.service.js';

describe('AttendanceService', () => {
  it('is defined', () => {
    expect(new AttendanceService()).toBeDefined();
  });

  it('returns "Hello World!" from getHello', () => {
    expect(new AttendanceService().getHello()).toBe('Hello World!');
  });
});
