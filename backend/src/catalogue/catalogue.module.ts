import { Module } from "@nestjs/common";
import { AdminProductsController } from "./admin-products.controller";
import { CatalogueService } from "./catalogue.service";
import { PublicCatalogueController } from "./public-catalogue.controller";

@Module({
  controllers: [PublicCatalogueController, AdminProductsController],
  providers: [CatalogueService],
})
export class CatalogueModule {}
