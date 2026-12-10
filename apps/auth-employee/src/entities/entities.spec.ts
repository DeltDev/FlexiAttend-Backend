import 'reflect-metadata';
import { getMetadataArgsStorage } from 'typeorm';
import { EmployeeEntity } from './employee.entity.js';
import { PositionEntity } from './position.entity.js';
import { UserEntity } from './user.entity.js';

const storage = getMetadataArgsStorage();

function tableName(target: unknown): string | undefined {
  return storage.tables.find((table) => table.target === target)?.name;
}

function columnNames(target: unknown): string[] {
  return storage.columns
    .filter((column) => column.target === target)
    .map((column) => String(column.options.name ?? column.propertyName).toUpperCase());
}

describe('auth entities map to the designed schema', () => {
  it('uses the table names from the ERD', () => {
    expect(tableName(UserEntity)).toBe('USERS');
    expect(tableName(EmployeeEntity)).toBe('EMPLOYEES');
    expect(tableName(PositionEntity)).toBe('POSITIONS');
  });

  it('maps the columns the migrations create', () => {
    expect(columnNames(UserEntity)).toEqual(
      expect.arrayContaining(['EMAIL', 'PASSWORDHASH', 'ROLE', 'ISACTIVE']),
    );
    expect(columnNames(EmployeeEntity)).toEqual(
      expect.arrayContaining(['USERID', 'FULLNAME', 'POSITIONID', 'JOINEDAT', 'EMPLOYMENTSTATUS']),
    );
    expect(columnNames(PositionEntity)).toEqual(expect.arrayContaining(['CODE', 'NAME']));
  });
});
