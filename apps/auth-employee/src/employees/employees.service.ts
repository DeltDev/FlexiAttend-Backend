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

  /**
   * Creates the login account and the employee profile in one transaction.
   * A missing position or a taken e-mail stops the transaction before a row
   * is written. The temporary password is returned once, in clear text.
   */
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
}
