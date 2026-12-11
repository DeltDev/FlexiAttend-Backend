import { ApiProperty } from "@nestjs/swagger";

export class EmployeeListMetaDto {
  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;

  @ApiProperty({ example: 5 })
  total!: number;

  @ApiProperty({ example: 1, description: 'At least 1, so the pager stays usable on an empty result.' })
  totalPages!: number;
}