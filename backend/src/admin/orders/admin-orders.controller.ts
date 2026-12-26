import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { AuthUser, CurrentUser, Roles } from "../../common/roles";
import { AssignPartnerDto, UpdateOrderStatusDto } from "./admin-orders.dto";
import { AdminOrdersService } from "./admin-orders.service";

@Controller("admin/orders")
@Roles("ADMIN")
export class AdminOrdersController {
  constructor(private readonly adminOrders: AdminOrdersService) {}

  /**
   * Lists orders for Admin:
   * - ?status=not_delivered  -> v_admin_orders_not_delivered
   * - ?status=delivered      -> v_admin_orders_delivered
   * - ?status=PLACED|...     -> filtered v_admin_orders_base
   */
  @Get()
  listOrders(@Query("status") status?: string) {
    return this.adminOrders.listOrders(status);
  }

  @Post(":id/status")
  updateStatus(
    @CurrentUser() admin: AuthUser,
    @Param("id") orderId: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.adminOrders.updateStatus(admin, orderId, dto);
  }

  @Post(":id/assign-partner")
  assignPartner(
    @CurrentUser() admin: AuthUser,
    @Param("id") orderId: string,
    @Body() dto: AssignPartnerDto,
  ) {
    return this.adminOrders.assignPartner(admin, orderId, dto);
  }
}
