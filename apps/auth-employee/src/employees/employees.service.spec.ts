import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EmployeesService } from './employees.service.js';
import { EmployeeEntity } from '../entities/employee.entity.js';
import { UserEntity } from '../entities/user.entity.js';

/** A query builder stub: every chain method returns itself. */
function queryBuilder(rows: unknown[], total: number) {
  const qb = {
    leftJoinAndSelect: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    take: vi.fn().mockReturnThis(),
    getManyAndCount: vi.fn().mockResolvedValue([rows, total]),
  };
  return qb;
}

function serviceWith(overrides: {
  employees?: Record<string, unknown>;
  positions?: Record<string, unknown>;
  dataSource?: Record<string, unknown>;
}) {
  const employees = { createQueryBuilder: vi.fn(), ...overrides.employees };
  const positions = { findOneBy: vi.fn(), ...overrides.positions };
  const dataSource = { transaction: vi.fn(), query: vi.fn(), ...overrides.dataSource };
  const service = new EmployeesService(
    employees as never,
    positions as never,
    dataSource as never,
  );
  return { service, employees, positions, dataSource };
}

describe('EmployeesService', () => {
  it('lists one page with the position join and the paging meta', async () => {
    const row = {
      id: 'e1',
      userId: 'u1',
      fullName: 'Budi Santoso',
      positionId: 'p1',
      joinedAt: new Date('2024-03-01T00:00:00Z'),
      phone: null,
      employmentStatus: 'ACTIVE',
      createdAt: new Date('2024-03-01T02:00:00Z'),
      updatedAt: new Date('2024-03-01T02:00:00Z'),
      user: { email: 'budi@dexa.co.id', isActive: 1 },
      position: { id: 'p1', code: 'IT-DEV', name: 'Backend Developer' },
    };
    const qb = queryBuilder([row], 41);
    const { service, employees } = serviceWith({
      employees: { createQueryBuilder: vi.fn(() => qb) },
    });

    const result = await service.list({
      page: 2,
      limit: 20,
      sort: 'fullName',
      order: 'asc',
      search: 'budi',
    });

    expect(employees.createQueryBuilder).toHaveBeenCalledWith('e');
    expect(qb.leftJoinAndSelect).toHaveBeenCalledWith('e.position', 'p');
    expect(qb.leftJoinAndSelect).toHaveBeenCalledWith('e.user', 'u');
    expect(qb.andWhere).toHaveBeenCalledWith(
      '(UPPER(e.fullName) LIKE :q OR UPPER(u.email) LIKE :q)',
      { q: '%BUDI%' },
    );
    expect(qb.skip).toHaveBeenCalledWith(20);
    expect(qb.take).toHaveBeenCalledWith(20);
    expect(result.data[0].position?.name).toBe('Backend Developer');
    expect(result.data[0].email).toBe('budi@dexa.co.id');
    expect(result.meta).toEqual({ page: 2, limit: 20, total: 41, totalPages: 3 });
  });

  it('keeps totalPages at 1 for an empty result', async () => {
    const qb = queryBuilder([], 0);
    const { service } = serviceWith({ employees: { createQueryBuilder: vi.fn(() => qb) } });

    const result = await service.list({ page: 1, limit: 20, sort: 'fullName', order: 'asc' });

    expect(result.data).toEqual([]);
    expect(result.meta.totalPages).toBe(1);
  });
});
