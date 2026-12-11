import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { currentMonthRange } from '@app/common';
import { EmployeeEntity } from '../entities/employee.entity.js';
import { PositionEntity } from '../entities/position.entity.js';
import { UserEntity } from '../entities/user.entity.js';
import { EmployeeQueryDto } from './dto/employee-query.dto.js';
import { EmployeeListResponseDto } from './dto/employee-list-response.dto.js';
import { CreateEmployeeDto, EMPLOYEE_MESSAGES } from './dto/create-employee.dto.js';
import { EmployeeCreatedDto } from './dto/employee-created.dto.js';
import { toEmployeeView } from './dto/employee-response-utils.js';
import { generateTemporaryPassword } from './temporary-password.js';
import { UpdateEmployeeDto } from './dto/update-employee.dto.js';
import { EmployeeDetailDto } from './dto/employee-detail.dto.js';
import { AttendanceSummaryDto } from './dto/attendance-summary.dto.js';


const DAY_MS = 86_400_000;

@Injectable()
export class EmployeesService {
  constructor(
    @InjectRepository(EmployeeEntity) private readonly employees: Repository<EmployeeEntity>,
    @InjectRepository(PositionEntity) private readonly positions: Repository<PositionEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async list(query: EmployeeQueryDto): Promise<EmployeeListResponseDto> {
    const { search, positionId, status, sort, order, page, limit } = query;

    const qb = this.employees
      .createQueryBuilder('e')
      .leftJoinAndSelect('e.position', 'p')
      .leftJoinAndSelect('e.user', 'u');

    if (search?.trim()) {
      qb.andWhere('(UPPER(e.fullName) LIKE :q OR UPPER(u.email) LIKE :q)', {
        q: `%${search.trim().toUpperCase()}%`,
      });
    }
    if (positionId) qb.andWhere('e.positionId = :positionId', { positionId });
    if (status) qb.andWhere('e.employmentStatus = :status', { status });

    qb.orderBy(sort === 'email' ? 'u.email' : `e.${sort}`, order.toUpperCase() as 'ASC' | 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [rows, total] = await qb.getManyAndCount();

    return {
      data: rows.map((row) => toEmployeeView(row)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  
  async create(dto: CreateEmployeeDto): Promise<EmployeeCreatedDto> {
    const email = dto.email.trim().toLowerCase();
    const temporaryPassword = generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, 10);
    const status = dto.employmentStatus ?? 'ACTIVE';

    return this.dataSource.transaction(async (manager) => {
      const position = await manager.findOneBy(PositionEntity, { id: dto.positionId });
      if (!position) throw new BadRequestException([EMPLOYEE_MESSAGES.positionMissing]);

      const taken = await manager.findOneBy(UserEntity, { email });
      if (taken) throw new BadRequestException([EMPLOYEE_MESSAGES.emailTaken]);

      const user = manager.create(UserEntity, {
        id: randomUUID(),
        email,
        role: 'EMPLOYEE',
        passwordHash,
        isActive: status === 'ACTIVE' ? 1 : 0,
      });
      await manager.save(user);

      const employee = manager.create(EmployeeEntity, {
        id: randomUUID(),
        userId: user.id,
        fullName: dto.fullName.trim(),
        positionId: position.id,
        joinedAt: dto.joinedAt ? new Date(`${dto.joinedAt}T00:00:00Z`) : new Date(),
        phone: dto.phone?.trim() ?? null,
        employmentStatus: status,
      });
      await manager.save(employee);

      return {
        employee: toEmployeeView({ ...employee, user, position }),
        user: { id: user.id, email: user.email, role: user.role },
        temporaryPassword,
      };
    });
  }

  async update(id: string, dto: UpdateEmployeeDto): Promise<EmployeeDetailDto> {
    const current = await this.employees.findOneBy({ id });
    if (!current) throw new NotFoundException([EMPLOYEE_MESSAGES.notFound]);

    if (dto.positionId) {
      const position = await this.positions.findOneBy({ id: dto.positionId });
      if (!position) throw new BadRequestException([EMPLOYEE_MESSAGES.positionMissing]);
    }

    await this.dataSource.transaction(async (manager) => {
      if (dto.email !== undefined) {
        const email = dto.email.trim().toLowerCase();
        const other = await manager.findOneBy(UserEntity, { email });
        if (other && other.id !== current.userId) {
          throw new BadRequestException([EMPLOYEE_MESSAGES.emailTaken]);
        }
        await manager.update(UserEntity, { id: current.userId }, { email });
      }

      if (dto.employmentStatus !== undefined) {
        await manager.update(
          UserEntity,
          { id: current.userId },
          { isActive: dto.employmentStatus === 'ACTIVE' ? 1 : 0 },
        );
      }

      const patch: Partial<EmployeeEntity> = {};
      if (dto.fullName !== undefined) patch.fullName = dto.fullName.trim();
      if (dto.positionId !== undefined) patch.positionId = dto.positionId;
      if (dto.phone !== undefined) patch.phone = dto.phone.trim();
      if (dto.joinedAt !== undefined) patch.joinedAt = new Date(`${dto.joinedAt}T00:00:00Z`);
      if (dto.employmentStatus !== undefined) patch.employmentStatus = dto.employmentStatus;
      if (Object.keys(patch).length > 0) {
        await manager.update(EmployeeEntity, { id }, patch);
      }
    });

    return this.findOne(id);
  }

 
  async deactivate(id: string): Promise<void> {
    const employee = await this.employees.findOneBy({ id });
    if (!employee) throw new NotFoundException([EMPLOYEE_MESSAGES.notFound]);

    await this.dataSource.transaction(async (manager) => {
      await manager.update(EmployeeEntity, { id }, { employmentStatus: 'INACTIVE' });
      await manager.update(UserEntity, { id: employee.userId }, { isActive: 0 });
    });
  }

  async findOne(id: string, from?: string, to?: string): Promise<EmployeeDetailDto> {
    const employee = await this.employees.findOne({
      where: { id },
      relations: { position: true, user: true },
    });
    if (!employee) throw new NotFoundException([EMPLOYEE_MESSAGES.notFound]);

    const range = this.resolveRange(from, to);
    return {
      ...toEmployeeView(employee),
      summary: await this.attendanceSummary(employee.id, range.from, range.to),
    };
  }

  private resolveRange(from?: string, to?: string): { from: string; to: string } {
    const month = currentMonthRange();
    const range = { from: from ?? month.from, to: to ?? month.to };
    const start = Date.parse(`${range.from}T00:00:00Z`);
    const end = Date.parse(`${range.to}T00:00:00Z`);
    if (Number.isNaN(start) || Number.isNaN(end)) {
      throw new BadRequestException([EMPLOYEE_MESSAGES.invalidDate]);
    }
    if (start > end) throw new BadRequestException([EMPLOYEE_MESSAGES.invalidRange]);
    if ((end - start) / DAY_MS > 366) {
      throw new BadRequestException([EMPLOYEE_MESSAGES.rangeTooLong]);
    }
    return range;
  }

  private async attendanceSummary(
    employeeId: string,
    from: string,
    to: string,
  ): Promise<AttendanceSummaryDto> {
    const rows: Array<{ PRESENT: number; LATE: number; CHECKEDOUT: number; TOTAL: number }> =
      await this.dataSource.query(
        `SELECT
           COUNT(CASE WHEN STATUS = 'PRESENT' THEN 1 END) AS PRESENT,
           COUNT(CASE WHEN STATUS = 'LATE' THEN 1 END) AS LATE,
           COUNT(CASE WHEN CHECKOUTAT IS NOT NULL THEN 1 END) AS CHECKEDOUT,
           COUNT(*) AS TOTAL
         FROM ATTENDANCES
         WHERE EMPLOYEEID = :1
           AND WORKDATE BETWEEN TO_DATE(:2, 'YYYY-MM-DD') AND TO_DATE(:3, 'YYYY-MM-DD')`,
        [employeeId, from, to],
      );

    const row = rows[0] ?? { PRESENT: 0, LATE: 0, CHECKEDOUT: 0, TOTAL: 0 };
    return {
      from,
      to,
      present: Number(row.PRESENT ?? 0),
      late: Number(row.LATE ?? 0),
      checkedOut: Number(row.CHECKEDOUT ?? 0),
      totalRecords: Number(row.TOTAL ?? 0),
    };
  }

}
