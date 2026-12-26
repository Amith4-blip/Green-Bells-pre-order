import { IsIn, IsOptional, IsString, IsUUID } from "class-validator";
import { OrderStatus } from "../../common/order-status.util";

export class UpdateOrderStatusDto {
  @IsIn(["CONFIRMED", "PACKED", "OUT_FOR_DELIVERY", "CANCELLED"])
  status: OrderStatus;

  @IsOptional()
  @IsString()
  note?: string;
}

export class AssignPartnerDto {
  @IsUUID()
  partnerId: string;
}
