import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { CommonService } from './common.service.js';
import { UserStatusService } from './auth/user-status.service.js';

/**
 * Global so both services can guard a route with the same code and the same
 * secret. `JwtModule.register({ global: true })` gives the guards a verifier;
 * the auth service still signs with its own registration in AuthModule.
 */
@Global()
@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET ?? 'dev-only-secret',
    }),
  ],
  providers: [CommonService, UserStatusService],
  exports: [CommonService, UserStatusService, JwtModule],
})
export class CommonModule {}
