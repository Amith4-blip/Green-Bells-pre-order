import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { AuthUser, CurrentUser, Roles } from "../common/roles";
import { CancelOrderDto, PlaceOrderDto, ReportIssueDto } from "./orders.dto";
import { OrdersService } from "./orders.service";

@Controller("orders")
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Roles("CUSTOMER")
  @Post()
  place(@CurrentUser() user: AuthUser, @Body() dto: PlaceOrderDto) {
    return this.orders.placeOrder(user, dto);
  }

  @Roles("CUSTOMER")
  @Get()
  listMine(@CurrentUser() user: AuthUser) {
    return this.orders.listCustomerOrders(user.id);
  }

  @Roles("CUSTOMER", "ADMIN")
  @Get(":id")
  getOne(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.orders.getOrderById(user, id);
  }

  @Roles("CUSTOMER", "ADMIN")
  @Post(":id/cancel")
  cancel(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() dto: CancelOrderDto) {
    return this.orders.cancelOrder(user, id, dto);
  }

  @Roles("CUSTOMER")
  @Post(":id/issues")
  issue(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() dto: ReportIssueDto) {
    return this.orders.reportIssue(user, id, dto);
  }
}
