import { Module } from "@nestjs/common";
import { AdminAuthController } from "./admin-auth.controller";
import { AuthService } from "./auth.service";
import { CustomerPartnerAuthController } from "./customer-partner-auth.controller";

@Module({
  controllers: [CustomerPartnerAuthController, AdminAuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
