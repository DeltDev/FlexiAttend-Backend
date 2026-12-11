import { Test } from '@nestjs/testing';
import 'reflect-metadata';
import { ROLES_KEY } from '@app/common';
import { PositionsController } from './positions.controller.js';
import { PositionsService } from './positions.service.js';

describe('PositionsController', () => {
  let controller: PositionsController;
  const positions = { findAll: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [PositionsController],
      providers: [{ provide: PositionsService, useValue: positions }],
    }).compile();
    controller = module.get(PositionsController);
  });

  it('delegates findAll to the service unchanged', async () => {
    positions.findAll.mockResolvedValue([{ id: 'p1', code: 'ENG', name: 'Engineering' }]);

    await expect(controller.findAll()).resolves.toEqual([
      { id: 'p1', code: 'ENG', name: 'Engineering' },
    ]);
    expect(positions.findAll).toHaveBeenCalledTimes(1);
  });

  it('is restricted to the HRD_ADMIN role', () => {
    expect(Reflect.getMetadata(ROLES_KEY, PositionsController)).toEqual(['HRD_ADMIN']);
  });
});
