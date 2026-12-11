import { Test } from '@nestjs/testing';
import 'reflect-metadata';
import { ROLES_KEY } from '@app/common';
import { EmployeesController } from './employees.controller.js';
import { EmployeesService } from './employees.service.js';
import type { EmployeeQueryDto } from './dto/employee-query.dto.js';

describe('EmployeesController', () => {
  let controller: EmployeesController;
  const employees = { list: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [EmployeesController],
      providers: [{ provide: EmployeesService, useValue: employees }],
    }).compile();
    controller = module.get(EmployeesController);
  });

  it('passes the query object to the service unchanged', async () => {
    const query = { page: 1, limit: 20, sort: 'fullName', order: 'asc' } as EmployeeQueryDto;
    employees.list.mockResolvedValue({ data: [], meta: {} });

    await expect(controller.list(query)).resolves.toEqual({ data: [], meta: {} });
    expect(employees.list).toHaveBeenCalledWith(query);
  });

  it('propagates a service failure', async () => {
    employees.list.mockRejectedValue(new Error('db down'));

    await expect(controller.list({} as EmployeeQueryDto)).rejects.toThrow('db down');
  });

  it('is restricted to the HRD_ADMIN role', () => {
    expect(Reflect.getMetadata(ROLES_KEY, EmployeesController)).toEqual(['HRD_ADMIN']);
  });
});
