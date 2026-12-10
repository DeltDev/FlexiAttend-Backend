import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AttendanceModule } from './../src/attendance.module.js';
import { SESSION_INVALID_MESSAGE, TOKEN_MESSAGES } from '@app/common';

/**
 * Guards are global on this service too (US-2.3): every route is private
 * unless it carries @Public(). No global prefix in this harness.
 */
describe('attendance (e2e, guarded API)', () => {
  let app: INestApplication<App>;
  let jwt: JwtService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AttendanceModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    jwt = app.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health stays public', async () => {
    const res = await request(app.getHttpServer()).get('/health');
    expect(res.status).toBe(200);
  });

  it('GET / without a token is refused', async () => {
    const res = await request(app.getHttpServer()).get('/');
    expect(res.status).toBe(401);
    expect(res.body.message).toEqual([TOKEN_MESSAGES.missing]);
  });

  it('GET / with a bad token is refused', async () => {
    const res = await request(app.getHttpServer())
      .get('/')
      .set('Authorization', 'Bearer not-a-token');
    expect(res.status).toBe(401);
    expect(res.body.message).toEqual([TOKEN_MESSAGES.invalid]);
  });

  it('GET / with a correctly signed token for an unknown user is refused', async () => {
    // Signed with the same secret, so only the database check can reject it.
    const token = await jwt.signAsync({ sub: randomUUID(), role: 'EMPLOYEE', employeeId: null });
    const res = await request(app.getHttpServer())
      .get('/')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.message).toEqual([SESSION_INVALID_MESSAGE]);
  });

  it('GET / with a signed token whose subject is not a UUID is refused', async () => {
    const token = await jwt.signAsync({ sub: 'not-a-uuid', role: 'EMPLOYEE', employeeId: null });
    const res = await request(app.getHttpServer())
      .get('/')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.message).toEqual([TOKEN_MESSAGES.invalid]);
  });
});
