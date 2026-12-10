import { Injectable, UnauthorizedException } from '@nestjs/common';
import { DataSource } from 'typeorm';

/** The contract's sentence for a token that outlives its account (US-2.3). */
export const SESSION_INVALID_MESSAGE = 'Sesi tidak valid, silakan login kembali';

/**
 * A token stays valid for 8 h, but HRD can deactivate the account at any
 * moment. Every guarded request checks the flag, so deactivation applies at
 * once instead of at the next login.
 */
@Injectable()
export class UserStatusService {
  constructor(private readonly dataSource: DataSource) {}

  async assertActive(userId: string): Promise<void> {
    const rows: Array<{ ISACTIVE?: number | string }> = await this.dataSource.query(
      'SELECT ISACTIVE FROM USERS WHERE ID = :1',
      [userId],
    );
    if (rows.length === 0 || Number(rows[0].ISACTIVE) !== 1) {
      throw new UnauthorizedException([SESSION_INVALID_MESSAGE]);
    }
  }
}
