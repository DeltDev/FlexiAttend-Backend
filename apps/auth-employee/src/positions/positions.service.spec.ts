import { PositionsService } from './positions.service.js';

describe('PositionsService', () => {
  function serviceWith(rows: unknown[]) {
    const find = vi.fn().mockResolvedValue(rows);
    const service = new PositionsService({ find } as never);
    return { service, find };
  }

  it('returns every position ordered by name ascending', async () => {
    const { service, find } = serviceWith([
      { id: 'p1', code: 'ENG', name: 'Engineering', createdAt: new Date() },
      { id: 'p2', code: 'IT-DEV', name: 'Backend Developer', createdAt: new Date() },
    ]);

    await expect(service.findAll()).resolves.toEqual([
      { id: 'p1', code: 'ENG', name: 'Engineering' },
      { id: 'p2', code: 'IT-DEV', name: 'Backend Developer' },
    ]);
    expect(find).toHaveBeenCalledWith({ order: { name: 'ASC' } });
  });

  it('maps rows to the public view and drops extra columns', async () => {
    const { service } = serviceWith([{ id: 'p1', code: 'HR', name: 'HRD', secret: 'x' }]);

    const [view] = await service.findAll();

    expect(view).toEqual({ id: 'p1', code: 'HR', name: 'HRD' });
    expect(view).not.toHaveProperty('secret');
  });

  it('returns an empty list when there are no positions', async () => {
    const { service } = serviceWith([]);

    await expect(service.findAll()).resolves.toEqual([]);
  });

  it('propagates a repository failure', async () => {
    const service = new PositionsService({
      find: vi.fn().mockRejectedValue(new Error('db down')),
    } as never);

    await expect(service.findAll()).rejects.toThrow('db down');
  });
});
