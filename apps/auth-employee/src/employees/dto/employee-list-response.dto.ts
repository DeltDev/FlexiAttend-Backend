import { ApiProperty } from "@nestjs/swagger";
import { EmployeeListMetaDto } from "./employee-list-meta.dto.js";
import { EmployeeViewDto } from "./employee-view.dto.js";

export class EmployeeListResponseDto {
  @ApiProperty({ type: [EmployeeViewDto] })
  data!: EmployeeViewDto[];

  @ApiProperty({ type: EmployeeListMetaDto })
  meta!: EmployeeListMetaDto;
}