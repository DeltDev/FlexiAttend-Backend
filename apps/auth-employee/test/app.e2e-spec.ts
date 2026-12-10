import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AuthEmployeeModule } from './../src/auth-employee.module.js';
import { TOKEN_MESSAGES } from '@app/common';

/**
 * Runs against the real module, so the global guards are active (US-2.3).
 * No global prefix here: the routes are /auth/*, /health and /.
 * Needs the seeded database (`pnpm migration:run && pnpm seed`).
 */
describe('auth-employee (e2e, guarded API)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AuthEmployeeModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health stays public for the compose probe', async () => {
    const res = await request(app.getHttpServer()).get('/health');
    expect(res.status).toBe(200);
  });

  it('GET / without a token is refused by the global guard', async () => {
    const res = await request(app.getHttpServer()).get('/');
    expect(res.status).toBe(401);
    expect(res.body.message).toEqual([TOKEN_MESSAGES.missing]);
  });

  it('GET / with a malformed header is refused', async () => {
    const res = await request(app.getHttpServer()).get('/').set('Authorization', 'Basic abc');
    expect(res.status).toBe(401);
    expect(res.body.message).toEqual([TOKEN_MESSAGES.malformed]);
  });

  it('GET /auth/me without a token is refused', async () => {
    const res = await request(app.getHttpServer()).get('/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.message).toEqual([TOKEN_MESSAGES.missing]);
  });

  it('GET /auth/me with a bad token is refused', async () => {
    const res = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', 'Bearer not-a-token');
    expect(res.status).toBe(401);
    expect(res.body.message).toEqual([TOKEN_MESSAGES.invalid]);
  });

  it('POST /auth/logout without a token is refused', async () => {
    const res = await request(app.getHttpServer()).post('/auth/logout');
    expect(res.status).toBe(401);
    expect(res.body.message).toEqual([TOKEN_MESSAGES.missing]);
  });

  it('POST /auth/login is public and answers the generic 401 for a wrong password', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ identifier: 'budi@dexa.co.id', password: 'SalahSekali#2026' });
    expect(res.status).toBe(401);
    expect(res.body.message).toEqual(['Email atau password salah']);
  });

  describe('with a valid token', () => {
    let token: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ identifier: 'budi@dexa.co.id', password: 'Rahasia#2026' });
      expect(res.status).toBe(200);
      token = res.body.accessToken as string;
    });

    it('GET /auth/me returns the caller profile with the employee record', async () => {
      const res = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.email).toBe('budi@dexa.co.id');
      expect(res.body.role).toBe('EMPLOYEE');
      expect(res.body.employee.fullName).toBe('Budi Santoso');
      expect(res.body.passwordHash).toBeUndefined();
    });

    it('POST /auth/logout answers 204 with an empty body', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/logout')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(204);
      expect(res.text).toBe('');
    });
  });
});
