import { Module } from "@nestjs/common";
import { AdminPartnersController } from "./admin-partners.controller";

@Module({ controllers: [AdminPartnersController] })
export class AdminPartnersModule {}
