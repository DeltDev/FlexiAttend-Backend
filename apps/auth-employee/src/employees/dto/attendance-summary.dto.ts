import { ApiProperty } from "@nestjs/swagger";

export class AttendanceSummaryDto {
  @ApiProperty({ example: '2026-12-01' })
  from!: string;

  @ApiProperty({ example: '2026-12-31' })
  to!: string;

  @ApiProperty({ example: 8 })
  present!: number;

  @ApiProperty({ example: 2 })
  late!: number;

  @ApiProperty({ example: 9 })
  checkedOut!: number;

  @ApiProperty({ example: 10 })
  totalRecords!: number;
}