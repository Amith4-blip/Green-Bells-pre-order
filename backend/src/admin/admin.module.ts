import { Module } from "@nestjs/common";
import { AdminIssuesModule } from "./issues/admin-issues.module";
import { AdminOrdersModule } from "./orders/admin-orders.module";
import { AdminPartnersModule } from "./partners/admin-partners.module";
import { AdminReportsModule } from "./reports/admin-reports.module";
import { AdminAuditModule } from "./security/admin-audit.module";
import { FarmersModule } from "./farmers/farmers.module";

@Module({
  imports: [
    AdminOrdersModule,
    FarmersModule,
    AdminPartnersModule,
    AdminReportsModule,
    AdminIssuesModule,
    AdminAuditModule,
  ],
})
export class AdminModule {}
