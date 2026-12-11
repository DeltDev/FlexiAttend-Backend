import { dateOnly, toEmployeeView } from './employee-response-utils.js';
import type { EmployeeEntity } from '../../entities/employee.entity.js';

function employee(overrides: Record<string, unknown> = {}) {
  return {
    id: 'e1',
    userId: 'u1',
    fullName: 'Budi Santoso',
    positionId: 'p1',
    joinedAt: new Date('2024-03-01T00:00:00Z'),
    phone: '081234567890',
    employmentStatus: 'ACTIVE',
    createdAt: new Date('2024-03-01T02:10:00Z'),
    updatedAt: new Date('2024-03-02T02:10:00Z'),
    user: { email: 'budi@dexa.co.id', isActive: 1 },
    position: { id: 'p1', code: 'IT-DEV', name: 'Backend Developer' },
    ...overrides,
  } as unknown as EmployeeEntity & {
    user?: { email: string; isActive: number } | null;
    position?: { id: string; code: string; name: string } | null;
  };
}

describe('dateOnly', () => {
  it('cuts an ISO string to the first 10 characters', () => {
    expect(dateOnly('2024-03-01T02:10:00.000Z')).toBe('2024-03-01');
    expect(dateOnly('2024-03-01')).toBe('2024-03-01');
  });

  it('formats a Date as its UTC calendar day', () => {
    expect(dateOnly(new Date('2024-03-01T23:59:59Z'))).toBe('2024-03-01');
  });
});

describe('toEmployeeView', () => {
  it('maps a full employee row to the view shape', () => {
    expect(toEmployeeView(employee())).toEqual({
      id: 'e1',
      email: 'budi@dexa.co.id',
      fullName: 'Budi Santoso',
      position: { id: 'p1', code: 'IT-DEV', name: 'Backend Developer' },
      phone: '081234567890',
      joinedAt: '2024-03-01',
      employmentStatus: 'ACTIVE',
      isActive: true,
      createdAt: '2024-03-01T02:10:00.000Z',
      updatedAt: '2024-03-02T02:10:00.000Z',
    });
  });

  it('uses an empty e-mail and isActive=true when the user row is missing', () => {
    const view = toEmployeeView(employee({ user: null }));

    expect(view.email).toBe('');
    expect(view.isActive).toBe(true);
  });

  it('maps isActive from the user flag (1 = active, anything else = false)', () => {
    expect(toEmployeeView(employee({ user: { email: 'a@b.id', isActive: 0 } })).isActive).toBe(false);
    expect(toEmployeeView(employee({ user: { email: 'a@b.id', isActive: 1 } })).isActive).toBe(true);
  });

  it('keeps position and phone null when they are absent', () => {
    const view = toEmployeeView(employee({ position: null, phone: undefined }));

    expect(view.position).toBeNull();
    expect(view.phone).toBeNull();
  });

  it('accepts a string joinedAt', () => {
    expect(toEmployeeView(employee({ joinedAt: '2024-03-01T00:00:00.000Z' })).joinedAt).toBe(
      '2024-03-01',
    );
  });
});
