import { Body, Controller, Delete, Get, Param, Put } from "@nestjs/common";
import { AuthUser, CurrentUser, Roles } from "../common/roles";
import { PutCartItemDto } from "./cart.dto";
import { CartService } from "./cart.service";

@Controller("cart")
@Roles("CUSTOMER")
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  getCart(@CurrentUser() user: AuthUser) {
    return this.cart.buildCartResponse(user.id);
  }

  @Put()
  putCart(@CurrentUser() user: AuthUser, @Body() dto: PutCartItemDto) {
    return this.cart.putItem(user.id, dto);
  }

  @Delete(":productId")
  removeItem(@CurrentUser() user: AuthUser, @Param("productId") productId: string) {
    return this.cart.removeItem(user.id, productId);
  }

  @Delete()
  clear(@CurrentUser() user: AuthUser) {
    return this.cart.clear(user.id);
  }
}
