import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { AuthUser, CurrentUser, Roles } from "../common/roles";
import { CompleteDeliveryDto, FailDeliveryDto } from "./delivery.dto";
import { DeliveryService } from "./delivery.service";

@Controller("deliveries")
@Roles("DELIVERY_PARTNER")
export class DeliveryController {
  constructor(private readonly delivery: DeliveryService) {}

  @Get("mine")
  mine(@CurrentUser() partner: AuthUser) {
    return this.delivery.listPartnerOrders(partner.id);
  }

  @Post(":orderId/pickup")
  pickup(@CurrentUser() partner: AuthUser, @Param("orderId") orderId: string) {
    return this.delivery.pickup(partner, orderId);
  }

  @Post(":orderId/complete")
  complete(
    @CurrentUser() partner: AuthUser,
    @Param("orderId") orderId: string,
    @Body() dto: CompleteDeliveryDto,
  ) {
    return this.delivery.completeDelivery(partner, orderId, dto);
  }

  @Post(":orderId/fail")
  fail(
    @CurrentUser() partner: AuthUser,
    @Param("orderId") orderId: string,
    @Body() dto: FailDeliveryDto,
  ) {
    return this.delivery.failDelivery(partner, orderId, dto);
  }
}
