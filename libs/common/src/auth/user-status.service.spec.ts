import { UnauthorizedException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { UserStatusService } from './user-status.service.js';

function serviceWith(rows: unknown[]) {
  const dataSource = { query: vi.fn().mockResolvedValue(rows) };
  const service = new UserStatusService(dataSource as unknown as DataSource);
  return { service, dataSource };
}

const userId = '8f14e45f-ceea-467a-9c05-4f0f0f1a2b3c';

describe('UserStatusService (US-2.3)', () => {
  it('passes for an active user and binds the id as a parameter', async () => {
    const { service, dataSource } = serviceWith([{ ISACTIVE: 1 }]);
    await expect(service.assertActive(userId)).resolves.toBeUndefined();
    expect(dataSource.query).toHaveBeenCalledWith('SELECT ISACTIVE FROM USERS WHERE ID = :1', [
      userId,
    ]);
  });

  it('accepts the driver value 1 as a string', async () => {
    const { service } = serviceWith([{ ISACTIVE: '1' }]);
    await expect(service.assertActive(userId)).resolves.toBeUndefined();
  });

  it('refuses a deactivated user', async () => {
    const { service } = serviceWith([{ ISACTIVE: 0 }]);
    await expect(service.assertActive(userId)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuses a user that no longer exists', async () => {
    const { service } = serviceWith([]);
    await expect(service.assertActive(userId)).rejects.toMatchObject({
      response: { message: ['Sesi tidak valid, silakan login kembali'] },
    });
  });
});
