import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmployeeEntity } from '../entities/employee.entity.js';
import { PositionEntity } from '../entities/position.entity.js';
import { UserEntity } from '../entities/user.entity.js';

const entities = [UserEntity, EmployeeEntity, PositionEntity];

/**
 * This service owns users, employees and positions. Connection settings come
 * from the same env names the health check uses, so a host run and the compose
 * stack need no code change.
 */
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'oracle' as const,
        username: process.env.DB_USER ?? 'dexa',
        password: process.env.DB_PASSWORD ?? 'DexaPass2026',
        connectString: `${process.env.DB_HOST ?? 'localhost'}:${process.env.DB_PORT ?? '1521'}/${process.env.DB_SERVICE_NAME ?? 'FREEPDB1'}`,
        entities,
        synchronize: false,
      }),
    }),
    TypeOrmModule.forFeature(entities),
  ],
})
export class DatabaseModule {}
