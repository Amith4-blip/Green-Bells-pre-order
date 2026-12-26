import { Controller, Get, Param, Query } from "@nestjs/common";
import { Public } from "../common/roles";
import { CatalogueService } from "./catalogue.service";

@Controller()
export class PublicCatalogueController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Public()
  @Get("categories")
  categories() {
    return this.catalogue.listCategories();
  }

  @Public()
  @Get("delivery-slots")
  slots() {
    return this.catalogue.listDeliverySlots();
  }

  @Public()
  @Get("products")
  products(@Query() query: { category?: string; q?: string; page?: string; limit?: string }) {
    return this.catalogue.listPublicProducts(query);
  }

  @Public()
  @Get("products/:idOrSlug")
  product(@Param("idOrSlug") idOrSlug: string) {
    return this.catalogue.getPublicProduct(idOrSlug);
  }
}
