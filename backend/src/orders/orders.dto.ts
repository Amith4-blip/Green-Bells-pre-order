import { IsIn, IsOptional, IsString, IsUUID } from "class-validator";

export class PlaceOrderDto {
  @IsUUID() addressId: string;
  @IsUUID() deliverySlotId: string;
  @IsIn(["COD", "ONLINE"]) paymentMethod: "COD" | "ONLINE";
  @IsOptional() @IsString() customerNotes?: string;
}

export class CancelOrderDto {
  @IsOptional() @IsString() reason?: string;
}

export class ReportIssueDto {
  @IsOptional() @IsUUID() orderItemId?: string;
  @IsIn(["DAMAGED", "STALE", "MISSING", "OTHER"]) issueType: "DAMAGED" | "STALE" | "MISSING" | "OTHER";
  @IsString() description: string;
  @IsOptional() @IsString() photoUrl?: string;
}
