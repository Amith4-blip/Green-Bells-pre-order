import { IsIn, IsOptional, IsString } from "class-validator";

export class ResolveIssueDto {
  @IsIn(["APPROVED_REFUND", "APPROVED_REPLACEMENT", "REJECTED", "RESOLVED"])
  status: "APPROVED_REFUND" | "APPROVED_REPLACEMENT" | "REJECTED" | "RESOLVED";

  @IsOptional() @IsString() adminNote?: string;
}
