import { EmployeeListMetaDto } from './employee-list-meta.dto.js';
import { EmployeeListResponseDto } from './employee-list-response.dto.js';
import { EmployeePositionDto } from './employee-position.dto.js';
import { EmployeeViewDto } from './employee-view.dto.js';
import { ErrorResponseDto, LoginResponseDto, LoginUserDto } from '../../auth/dto/login-response.dto.js';
import { MeEmployeeDto, MePositionDto, MeResponseDto } from '../../auth/dto/me-response.dto.js';

describe('plain response DTOs', () => {
  it('lets callers assign the documented fields', () => {
    const position = new EmployeePositionDto();
    position.id = 'p1';
    position.code = 'IT-DEV';
    position.name = 'Backend Developer';
    expect(position.code).toBe('IT-DEV');

    const meta = new EmployeeListMetaDto();
    meta.page = 1;
    meta.limit = 20;
    meta.total = 0;
    meta.totalPages = 1;
    expect(meta.totalPages).toBe(1);

    const view = new EmployeeViewDto();
    view.id = 'e1';
    view.position = position;
    view.phone = null;
    expect(view.position?.name).toBe('Backend Developer');

    const list = new EmployeeListResponseDto();
    list.data = [view];
    list.meta = meta;
    expect(list.data).toHaveLength(1);

    const user = new LoginUserDto();
    user.role = 'EMPLOYEE';
    user.employeeId = null;
    user.fullName = null;
    expect(user.employeeId).toBeNull();

    const login = new LoginResponseDto();
    login.accessToken = 'token';
    login.tokenType = 'Bearer';
    login.expiresIn = 28800;
    login.user = user;
    expect(login.tokenType).toBe('Bearer');

    const error = new ErrorResponseDto();
    error.statusCode = 401;
    error.error = 'Unauthorized';
    error.message = ['Token tidak ditemukan'];
    error.path = '/api/auth/me';
    error.timestamp = '2026-12-11T00:00:00.000Z';
    expect(error.message).toEqual(['Token tidak ditemukan']);

    const mePosition = new MePositionDto();
    mePosition.code = 'ENG';
    const meEmployee = new MeEmployeeDto();
    meEmployee.position = mePosition;
    meEmployee.phone = null;
    const me = new MeResponseDto();
    me.role = 'EMPLOYEE';
    me.employee = meEmployee;
    expect(me.employee?.position?.code).toBe('ENG');
  });
});
