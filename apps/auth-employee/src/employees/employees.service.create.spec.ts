import { BadRequestException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { EmployeesService } from './employees.service.js';
import { CreateEmployeeDto } from './dto/create-employee.dto.js';

const POSITION = { id: 'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d', code: 'IT-DEV', name: 'Backend Developer' };

function serviceWith(position: unknown, takenUser: unknown) {
  const saved: Array<{ entity: unknown; data: Record<string, unknown> }> = [];
  const manager = {
    findOneBy: vi.fn().mockResolvedValueOnce(position).mockResolvedValueOnce(takenUser),
    create: vi.fn((entity: unknown, data: Record<string, unknown>) => ({
      ...data,
      createdAt: new Date('2026-01-06T00:00:00Z'),
      updatedAt: new Date('2026-01-06T00:00:00Z'),
    })),
    save: vi.fn(async (row: Record<string, unknown>) => {
      saved.push({ entity: row, data: row });
      return row;
    }),
  };
  const dataSource = { transaction: vi.fn((run: (m: unknown) => unknown) => run(manager)) };
  const service = new EmployeesService({} as never, {} as never, dataSource as never);
  return { service, manager, saved, dataSource };
}

const dto: CreateEmployeeDto = {
  fullName: '  Nadia Putri  ',
  email: '  Nadia.Putri@Dexa.co.id ',
  positionId: POSITION.id,
};

describe('EmployeesService.create', () => {
  it('writes the account, the profile and returns the temporary password', async () => {
    const { service, dataSource } = serviceWith(POSITION, null);

    const result = await service.create(dto);

    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(result.user.role).toBe('EMPLOYEE');
    expect(result.employee.email).toBe('nadia.putri@dexa.co.id');
    expect(result.employee.fullName).toBe('Nadia Putri');
    expect(result.employee.position).toEqual(POSITION);
    expect(result.temporaryPassword).toHaveLength(12);
  });

  it('stores the lowercase trimmed e-mail on both the user and the view', async () => {
    const { service, manager } = serviceWith(POSITION, null);

    const result = await service.create({ ...dto, email: ' Nadia@Dexa.CO.ID ' });

    const userCreate = manager.create.mock.calls.find((call) => call[1].role === 'EMPLOYEE');
    expect(userCreate?.[1].email).toBe('nadia@dexa.co.id');
    expect(result.user.email).toBe('nadia@dexa.co.id');
  });

  it('stores only the bcrypt hash of the returned password', async () => {
    const { service, manager } = serviceWith(POSITION, null);

    const result = await service.create(dto);

    const userCreate = manager.create.mock.calls.find((call) => call[1].role === 'EMPLOYEE');
    const hash = String(userCreate?.[1].passwordHash);
    expect(hash).not.toBe(result.temporaryPassword);
    expect(hash.startsWith('$2')).toBe(true);
    await expect(bcrypt.compare(result.temporaryPassword, hash)).resolves.toBe(true);
  });

  it('creates an active login by default', async () => {
    const { service, manager } = serviceWith(POSITION, null);

    const result = await service.create(dto);

    const userCreate = manager.create.mock.calls.find((call) => call[1].role === 'EMPLOYEE');
    expect(userCreate?.[1].isActive).toBe(1);
    expect(result.employee.isActive).toBe(true);
    expect(result.employee.employmentStatus).toBe('ACTIVE');
  });

  it('creates a login that cannot sign in when the status is INACTIVE', async () => {
    const { service, manager } = serviceWith(POSITION, null);

    const result = await service.create({ ...dto, employmentStatus: 'INACTIVE' });

    const userCreate = manager.create.mock.calls.find((call) => call[1].role === 'EMPLOYEE');
    expect(userCreate?.[1].isActive).toBe(0);
    expect(result.employee.employmentStatus).toBe('INACTIVE');
  });

  it('uses today when joinedAt is empty and keeps the given day otherwise', async () => {
    const first = serviceWith(POSITION, null);
    await first.service.create(dto);
    const defaultJoined = first.saved[1].data.joinedAt as Date;
    expect(defaultJoined.toISOString().slice(0, 10)).toBe(new Date().toISOString().slice(0, 10));

    const second = serviceWith(POSITION, null);
    await second.service.create({ ...dto, joinedAt: '2026-01-06' });
    expect((second.saved[1].data.joinedAt as Date).toISOString()).toBe('2026-01-06T00:00:00.000Z');
  });

  it('stores a trimmed phone, or null when it is absent', async () => {
    const withPhone = serviceWith(POSITION, null);
    const result = await withPhone.service.create({ ...dto, phone: ' 081234567890 ' });
    expect(result.employee.phone).toBe('081234567890');
    expect(withPhone.saved[1].data.phone).toBe('081234567890');

    const withoutPhone = serviceWith(POSITION, null);
    const plain = await withoutPhone.service.create(dto);
    expect(plain.employee.phone).toBeNull();
  });

  it('refuses a position that does not exist and writes nothing', async () => {
    const { service, manager } = serviceWith(null, null);

    await expect(service.create(dto)).rejects.toBeInstanceOf(BadRequestException);
    expect(manager.create).not.toHaveBeenCalled();
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('refuses a taken e-mail before it writes a row', async () => {
    const { service, manager } = serviceWith(POSITION, { id: 'other-user' });

    await expect(service.create(dto)).rejects.toBeInstanceOf(BadRequestException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('links the profile to the account it just created', async () => {
    const { service, saved } = serviceWith(POSITION, null);

    const result = await service.create(dto);

    expect(saved[0].data.email).toBe('nadia.putri@dexa.co.id');
    expect(saved[1].data.userId).toBe(saved[0].data.id);
    expect(saved[1].data.positionId).toBe(POSITION.id);
    expect(result.employee.id).toBe(saved[1].data.id);
  });
});
