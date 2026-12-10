import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';
import oracledb from 'oracledb';
import { Public } from '@app/common';

// Public: the compose healthcheck cannot hold a token (US-2.3).
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthCheckService) {}

  @Get()
  @HealthCheck()
  check() {
    return this.health.check([
      async () => {
        const connection = await oracledb.getConnection({
          user: process.env.DB_USER ?? 'dexa',
          password: process.env.DB_PASSWORD ?? 'DexaPass2026',
          connectString: `${process.env.DB_HOST ?? 'localhost'}:${process.env.DB_PORT ?? '1521'}/${process.env.DB_SERVICE_NAME ?? 'FREEPDB1'}`,
        });
        try {
          await connection.execute('SELECT 1 FROM DUAL');
        } finally {
          await connection.close();
        }
        return { database: { status: 'up' } };
      },
    ]);
  }
}
