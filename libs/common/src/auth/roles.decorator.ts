import { SetMetadata } from '@nestjs/common';
import type { UserRole } from './jwt-payload.js';

export const ROLES_KEY = 'roles';

/** A handler with no @Roles means "any signed-in role", per the contract. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
