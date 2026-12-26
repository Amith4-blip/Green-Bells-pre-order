import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { AuthUser, CurrentUser, Roles } from "../common/roles";
import { AttachImageDto, CreateProductDto, PresignImageDto, UpdateProductDto } from "./catalogue.dto";
import { CatalogueService } from "./catalogue.service";

@Controller("admin/products")
@Roles("ADMIN")
export class AdminProductsController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get()
  adminList(@Query("includeRemoved") includeRemoved?: string) {
    return this.catalogue.listAdminProducts(includeRemoved === "true");
  }

  @Post()
  adminCreate(@CurrentUser() admin: AuthUser, @Body() dto: CreateProductDto) {
    return this.catalogue.createProduct(admin, dto);
  }

  @Patch(":id")
  adminUpdate(@CurrentUser() admin: AuthUser, @Param("id") id: string, @Body() dto: UpdateProductDto) {
    return this.catalogue.updateProduct(admin, id, dto);
  }

  @Delete(":id")
  adminDelete(@CurrentUser() admin: AuthUser, @Param("id") id: string) {
    return this.catalogue.removeProduct(admin, id);
  }

  @Post(":id/images/presign")
  presignImage(@Param("id") id: string, @Body() dto: PresignImageDto) {
    return this.catalogue.presignImage(id, dto);
  }

  @Post(":id/images")
  attachImage(@CurrentUser() admin: AuthUser, @Param("id") id: string, @Body() dto: AttachImageDto) {
    return this.catalogue.attachImage(admin, id, dto);
  }
}
