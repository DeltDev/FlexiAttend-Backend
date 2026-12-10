export type UserRole = 'EMPLOYEE' | 'HRD_ADMIN';

/** Claims the auth service signs and every guard reads (US-2.3). */
export interface JwtPayload {
  sub: string;
  role: UserRole;
  employeeId: string | null;
  iat?: number;
  exp?: number;
}
