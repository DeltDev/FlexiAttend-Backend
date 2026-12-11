import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { EmployeeLiteDto } from './dto/attendance-view.dto.js';

/**
 * Read-only view of EMPLOYEES + POSITIONS for the HRD table. The
 * attendance service never writes those tables; it batches one query per page
 * and caches the answer for a minute, so a table with twenty rows does not
 * run twenty lookups.
 */
@Injectable()
export class EmployeeDirectoryService {
  private readonly cache = new Map<string, { value: EmployeeLiteDto; expiresAt: number }>();
  private readonly ttlMs = 60_000;

  constructor(private readonly dataSource: DataSource) {}

  async employees(ids: string[]): Promise<Map<string, EmployeeLiteDto>> {
    const unique = [...new Set(ids)];
    const result = new Map<string, EmployeeLiteDto>();
    const missing: string[] = [];

    for (const id of unique) {
      const now = Date.now();
      const hit = this.cache.get(id);
      if (hit && hit.expiresAt > now) result.set(id, hit.value);
      else missing.push(id);
    }
    if (missing.length === 0) return result;

    const binds = missing.map((_, index) => `:${index + 1}`).join(', ');
    const rows: Array<{ ID: string; FULLNAME: string; POSITIONNAME: string | null }> =
      await this.dataSource.query(
        `SELECT e.ID, e.FULLNAME, p.NAME AS POSITIONNAME
           FROM EMPLOYEES e
           LEFT JOIN POSITIONS p ON p.ID = e.POSITIONID
          WHERE e.ID IN (${binds})`,
        missing,
      );

    const now = Date.now();
    for (const row of rows) {
      const value: EmployeeLiteDto = {
        fullName: row.FULLNAME,
        position: row.POSITIONNAME ?? null,
      };
      this.cache.set(row.ID, { value, expiresAt: now + this.ttlMs });
      result.set(row.ID, value);
    }
    return result;
  }

  /** One employee, for the detail view. */
  async one(id: string): Promise<EmployeeLiteDto | null> {
    return (await this.employees([id])).get(id) ?? null;
  }
}
