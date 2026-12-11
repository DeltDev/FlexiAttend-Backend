import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PositionEntity } from '../entities/position.entity.js';

export interface PositionView {
  id: string;
  code: string;
  name: string;
}


@Injectable()
export class PositionsService {
  constructor(
    @InjectRepository(PositionEntity) private readonly positions: Repository<PositionEntity>,
  ) {}

  async findAll(): Promise<PositionView[]> {
    const rows = await this.positions.find({ order: { name: 'ASC' } });
    return rows.map((row) => ({ id: row.id, code: row.code, name: row.name }));
  }
}
