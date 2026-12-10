import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from '../entities/user.entity.js';
import { EmployeeEntity } from '../entities/employee.entity.js';
import { JwtModule } from '@nestjs/jwt';
import { LoginAttemptsService } from './login-attempts.service.js';
import { jwtExpiresInSeconds } from './jwt-config.js';

@Module({
  controllers: [AuthController],
  providers: [AuthService, LoginAttemptsService],
  imports: [
    TypeOrmModule.forFeature([UserEntity, EmployeeEntity]),
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: process.env.JWT_SECRET ?? 'dev-only-secret',
        // The JWT library wants a number or a typed duration string. Parsing
        // "8h" to 28800 here keeps `.env` readable and the type correct.
        signOptions: { expiresIn: jwtExpiresInSeconds() },
      }),
    }),
  ],
})
export class AuthModule {}
