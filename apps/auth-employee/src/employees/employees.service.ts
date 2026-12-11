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
import { toEmployeeView } from './dto/employee-response-utils.js';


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

  
}
