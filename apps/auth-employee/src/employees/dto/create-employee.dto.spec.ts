import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateEmployeeDto, EMPLOYEE_MESSAGES } from './create-employee.dto.js';

const POSITION_ID = 'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d';

const valid = {
  fullName: 'Nadia Putri',
  email: 'nadia.putri@dexa.co.id',
  positionId: POSITION_ID,
};

async function validateBody(input: Record<string, unknown>) {
  const dto = plainToInstance(CreateEmployeeDto, input);
  return { dto, errors: await validate(dto) };
}

describe('CreateEmployeeDto', () => {
  it('accepts the minimal body', async () => {
    const { errors } = await validateBody(valid);
    expect(errors).toEqual([]);
  });

  it('accepts the optional fields when they are valid', async () => {
    const { errors } = await validateBody({
      ...valid,
      fullName: 'Nadia Putri Lestari',
      joinedAt: '2026-01-06',
      phone: '+62 812-3456-7890',
      employmentStatus: 'INACTIVE',
    });
    expect(errors).toEqual([]);
  });

  it.each([
    ['a missing full name', { ...valid, fullName: undefined }],
    ['a one-letter full name', { ...valid, fullName: 'N' }],
    ['a full name over 120 characters', { ...valid, fullName: 'x'.repeat(121) }],
    ['a missing e-mail', { ...valid, email: undefined }],
    ['an e-mail without @', { ...valid, email: 'nadia.dexa.co.id' }],
    ['a missing position', { ...valid, positionId: undefined }],
    ['a position that is not a UUID', { ...valid, positionId: 'IT-DEV' }],
    ['a joined date in another format', { ...valid, joinedAt: '06-01-2026' }],
    ['a phone with letters', { ...valid, phone: 'call-me-now' }],
    ['a phone that is too short', { ...valid, phone: '12345' }],
    ['an unknown employment status', { ...valid, employmentStatus: 'FIRED' }],
  ])('rejects %s', async (_label, input) => {
    const { errors } = await validateBody(input as Record<string, unknown>);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('uses the shared message for a bad joined date', async () => {
    const { errors } = await validateBody({ ...valid, joinedAt: '2026/01/06' });
    const joined = errors.find((error) => error.property === 'joinedAt');
    expect(Object.values(joined?.constraints ?? {})).toContain(EMPLOYEE_MESSAGES.invalidDate);
  });

  it('reports a password field as not allowed, so the pipe refuses it', async () => {
    const dto = plainToInstance(CreateEmployeeDto, { ...valid, password: 'Rahasia#2026' });
    const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
    expect(errors.some((error) => error.property === 'password')).toBe(true);
  });

  it('exposes the message set the service throws', () => {
    expect(EMPLOYEE_MESSAGES).toMatchObject({
      emailTaken: 'Email sudah terdaftar',
      positionMissing: 'Posisi tidak ditemukan',
      notFound: 'Karyawan tidak ditemukan',
    });
  });
});
