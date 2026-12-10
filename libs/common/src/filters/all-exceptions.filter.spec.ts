import { BadRequestException, ForbiddenException, HttpStatus } from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter.js';

describe('AllExceptionsFilter', () => {
  const filter = new AllExceptionsFilter();
  const path = '/api/auth/login';

  it('keeps a validation message array and the English reason phrase', () => {
    const body = filter.toBody(
      new BadRequestException(['identifier harus diisi', 'password minimal 8 karakter']),
      path,
    );

    expect(body).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      message: ['identifier harus diisi', 'password minimal 8 karakter'],
      path,
    });
    expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
  });

  it('wraps a single string message in an array', () => {
    const body = filter.toBody(new ForbiddenException('Akun Anda tidak aktif.'), path);
    expect(body.message).toEqual(['Akun Anda tidak aktif.']);
    expect(body.error).toBe('Forbidden');
  });

  it('turns an unknown error into a generic 500 with no internals', () => {
    const body = filter.toBody(new Error('connect ECONNREFUSED 127.0.0.1:1521'), path);
    expect(body.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(body.message).toEqual(['Terjadi kesalahan pada server']);
  });

  it('translates an unknown field (whitelistValidation) to Indonesian', () => {
    const body = filter.toBody(
      new BadRequestException(['property email should not exist']),
      path,
    );
    expect(body.statusCode).toBe(400);
    expect(body.error).toBe('Bad Request');
    expect(body.message).toEqual(['field email tidak dikenal']);
  });

  it('does not mangle other messages', () => {
    const body = filter.toBody(new ForbiddenException('Akun Anda tidak aktif. Hubungi HRD.'), path);
    expect(body.message).toEqual(['Akun Anda tidak aktif. Hubungi HRD.']);
  });

  it('maps a duplicate key to 409 and an unreachable database to 503', () => {
    expect(filter.toBody(new Error('ORA-00001: unique constraint violated'), path).statusCode).toBe(
      HttpStatus.CONFLICT,
    );
    expect(filter.toBody(new Error('ORA-12514: listener does not know service'), path).statusCode).toBe(
      HttpStatus.SERVICE_UNAVAILABLE,
    );
  });
});
