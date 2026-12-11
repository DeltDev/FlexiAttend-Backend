import { Test } from '@nestjs/testing';
import 'reflect-metadata';
import { ROLES_KEY } from '@app/common';
import { EmployeesController } from './employees.controller.js';
import { EmployeesService } from './employees.service.js';
import type { EmployeeQueryDto } from './dto/employee-query.dto.js';
import type { CreateEmployeeDto } from './dto/create-employee.dto.js';

describe('EmployeesController', () => {
  let controller: EmployeesController;
  const employees = { list: vi.fn(), create: vi.fn() };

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

  it('passes the create body to the service unchanged', async () => {
    const body = {
      fullName: 'Nadia Putri',
      email: 'nadia@dexa.co.id',
      positionId: 'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
    } as CreateEmployeeDto;
    employees.create.mockResolvedValue({ temporaryPassword: 'abc' });

    await expect(controller.create(body)).resolves.toEqual({ temporaryPassword: 'abc' });
    expect(employees.create).toHaveBeenCalledWith(body);
  });

  it('propagates a list failure', async () => {
    employees.list.mockRejectedValue(new Error('db down'));

    await expect(controller.list({} as EmployeeQueryDto)).rejects.toThrow('db down');
  });

  it('propagates a create failure', async () => {
    employees.create.mockRejectedValue(new Error('email taken'));

    await expect(controller.create({} as CreateEmployeeDto)).rejects.toThrow('email taken');
  });

  it('is restricted to the HRD_ADMIN role', () => {
    expect(Reflect.getMetadata(ROLES_KEY, EmployeesController)).toEqual(['HRD_ADMIN']);
  });
});
