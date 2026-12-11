import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EMPLOYEE_SORTS, EmployeeQueryDto } from './employee-query.dto.js';

describe('EmployeeQueryDto (validation)', () => {
  async function validateQuery(input: Record<string, unknown>) {
    const dto = plainToInstance(EmployeeQueryDto, input);
    const errors = await validate(dto);
    return { dto, errors };
  }

  it('applies the defaults on an empty query', async () => {
    const { dto, errors } = await validateQuery({});

    expect(errors).toEqual([]);
    expect(dto.sort).toBe('fullName');
    expect(dto.order).toBe('asc');
    expect(dto.page).toBe(1);
    expect(dto.limit).toBe(20);
  });

  it('exposes the accepted sort list', () => {
    expect(EMPLOYEE_SORTS).toEqual(['fullName', 'email', 'joinedAt', 'createdAt']);
  });

  it('accepts a valid full query and converts numbers', async () => {
    const { dto, errors } = await validateQuery({
      search: 'budi',
      positionId: 'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
      status: 'ACTIVE',
      sort: 'email',
      order: 'desc',
      page: '2',
      limit: '50',
    });

    expect(errors).toEqual([]);
    expect(dto.page).toBe(2);
    expect(dto.limit).toBe(50);
  });

  it.each([
    ['search', { search: 'x'.repeat(121) }],
    ['positionId not a UUID', { positionId: 'nope' }],
    ['status outside the enum', { status: 'MAYBE' }],
    ['unknown sort', { sort: 'salary' }],
    ['unknown order', { order: 'up' }],
    ['page below 1', { page: 0 }],
    ['limit at 0', { limit: 0 }],
    ['limit above 100', { limit: 101 }],
    ['non-integer page', { page: 'abc' }],
  ])('rejects %s', async (_label, input) => {
    const { errors } = await validateQuery(input as Record<string, unknown>);

    expect(errors.length).toBeGreaterThan(0);
  });
});
