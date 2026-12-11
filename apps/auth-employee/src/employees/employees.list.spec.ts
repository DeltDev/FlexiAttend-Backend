import { EmployeesService } from './employees.service.js';

function queryBuilder(rows: unknown[], total: number) {
  return {
    leftJoinAndSelect: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    take: vi.fn().mockReturnThis(),
    getManyAndCount: vi.fn().mockResolvedValue([rows, total]),
  };
}

function serviceWith(employees: Record<string, unknown>) {
  return new EmployeesService(employees as never, {} as never, {} as never);
}

describe('EmployeesService.list (branches not covered above)', () => {
  const base = { page: 1, limit: 20, sort: 'fullName' as const, order: 'asc' as const };

  it('adds the position filter when positionId is set', async () => {
    const qb = queryBuilder([], 0);
    const service = serviceWith({ createQueryBuilder: vi.fn(() => qb) });

    await service.list({ ...base, positionId: 'p1' });

    expect(qb.andWhere).toHaveBeenCalledWith('e.positionId = :positionId', { positionId: 'p1' });
  });

  it('adds the status filter when status is set', async () => {
    const qb = queryBuilder([], 0);
    const service = serviceWith({ createQueryBuilder: vi.fn(() => qb) });

    await service.list({ ...base, status: 'INACTIVE' });

    expect(qb.andWhere).toHaveBeenCalledWith('e.employmentStatus = :status', { status: 'INACTIVE' });
  });

  it('orders by the user e-mail when sort is email', async () => {
    const qb = queryBuilder([], 0);
    const service = serviceWith({ createQueryBuilder: vi.fn(() => qb) });

    await service.list({ ...base, sort: 'email', order: 'desc' });

    expect(qb.orderBy).toHaveBeenCalledWith('u.email', 'DESC');
  });

  it('orders by joinedAt descending when asked', async () => {
    const qb = queryBuilder([], 0);
    const service = serviceWith({ createQueryBuilder: vi.fn(() => qb) });

    await service.list({ ...base, sort: 'joinedAt', order: 'desc' });

    expect(qb.orderBy).toHaveBeenCalledWith('e.joinedAt', 'DESC');
  });

  it('ignores a blank search and does not filter', async () => {
    const qb = queryBuilder([], 0);
    const service = serviceWith({ createQueryBuilder: vi.fn(() => qb) });

    await service.list({ ...base, search: '   ' });

    expect(qb.andWhere).not.toHaveBeenCalled();
  });

  it('trims and upper-cases the search term', async () => {
    const qb = queryBuilder([], 0);
    const service = serviceWith({ createQueryBuilder: vi.fn(() => qb) });

    await service.list({ ...base, search: '  budi ' });

    expect(qb.andWhere).toHaveBeenCalledWith(expect.stringContaining('LIKE :q'), { q: '%BUDI%' });
  });

  it('pages with skip = (page - 1) * limit', async () => {
    const qb = queryBuilder([], 0);
    const service = serviceWith({ createQueryBuilder: vi.fn(() => qb) });

    await service.list({ ...base, page: 3, limit: 10 });

    expect(qb.skip).toHaveBeenCalledWith(20);
    expect(qb.take).toHaveBeenCalledWith(10);
  });
});
