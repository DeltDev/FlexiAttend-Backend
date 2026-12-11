import { ApiProperty } from "@nestjs/swagger";
import { EmployeeViewDto } from "./employee-view.dto.js";
import { AttendanceSummaryDto } from "./attendance-summary.dto.js";

export class EmployeeDetailDto extends EmployeeViewDto {
  @ApiProperty({ type: AttendanceSummaryDto })
  summary!: AttendanceSummaryDto;
}
