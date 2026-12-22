import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { DatabaseModule } from "./database/database.service";
import { RedisModule } from "./redis/redis.service";
import { StorageModule } from "./storage/storage.service";
import { NotificationsModule } from "./notifications/notifications.service";
import { AuthModule } from "./auth/auth.module";
import { AddressesModule } from "./addresses/addresses.module";
import { FarmersModule } from "./farmers/farmers.module";
import { CatalogueModule } from "./catalogue/catalogue.module";
import { CartModule } from "./cart/cart.module";
import { OrdersModule } from "./orders/orders.module";
import { PaymentsModule } from "./payments/payments.module";
import { DeliveryModule } from "./delivery/delivery.module";
import { ReportsModule } from "./reports/reports.module";
import { JwtAuthGuard, RolesGuard } from "./common/guards";
import { loadConfig } from "./config/env";

const cfg = loadConfig();

@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: cfg.jwtSecret,
      signOptions: { expiresIn: cfg.jwtExpiresIn as any },
    }),
    DatabaseModule,
    RedisModule,
    StorageModule,
    NotificationsModule,
    AuthModule,
    AddressesModule,
    FarmersModule,
    CatalogueModule,
    CartModule,
    OrdersModule,
    PaymentsModule,
    DeliveryModule,
    ReportsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
