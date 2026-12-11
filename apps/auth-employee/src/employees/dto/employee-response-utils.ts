
import type { EmployeeEntity } from '../../entities/employee.entity.js';

import { EmployeeViewDto } from './employee-view.dto.js';


export function dateOnly(value: Date | string): string {
  return typeof value === 'string' ? value.slice(0, 10) : new Date(value).toISOString().slice(0, 10);
}


export function toEmployeeView(
  employee: EmployeeEntity & {
    user?: { email: string; isActive: number } | null;
    position?: { id: string; code: string; name: string } | null;
  },
): EmployeeViewDto {
  return {
    id: employee.id,
    email: employee.user?.email ?? '',
    fullName: employee.fullName,
    position: employee.position
      ? { id: employee.position.id, code: employee.position.code, name: employee.position.name }
      : null,
    phone: employee.phone ?? null,
    joinedAt: dateOnly(employee.joinedAt),
    employmentStatus: employee.employmentStatus,
    isActive: employee.user ? Number(employee.user.isActive) === 1 : true,
    createdAt: new Date(employee.createdAt).toISOString(),
    updatedAt: new Date(employee.updatedAt).toISOString(),
  };
}
