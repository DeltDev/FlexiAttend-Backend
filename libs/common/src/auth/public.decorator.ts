import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * The only opt-out from the global JWT guard. Health and login use it;
 * nothing else may.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
