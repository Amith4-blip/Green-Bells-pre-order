import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  UnauthorizedException,
} from "@nestjs/common";
import { IsInt, IsOptional, IsString, Matches, Min } from "class-validator";
import { DatabaseService } from "../database/database.service";
import { NotificationsService } from "../notifications/notifications.service";
import { AuthUser, CurrentUser, Roles } from "../common/roles";
import { hmacSha256Hex, timingSafeEqualHex } from "../common/crypto.util";
import { loadConfig } from "../config/env";

class CompleteDeliveryDto {
  @Matches(/^[0-9]{4}$/, { message: "Customer delivery OTP must be 4 digits" })
  otp: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  cashCollectedPaise?: number;
}

class FailDeliveryDto {
  @IsString()
  reason: string;
}

@Injectable()
export class DeliveryService {
  private readonly cfg = loadConfig();

  constructor(
    private readonly db: DatabaseService,
    private readonly notifications: NotificationsService,
  ) {}

  async listPartnerOrders(partnerId: string) {
    const res = await this.db.query(
      `SELECT
         d.id AS delivery_id, d.order_id, d.attempt_number, d.assigned_at, d.picked_up_at,
         d.out_for_delivery_at, d.delivered_at, d.failed_at, d.failure_reason,
         d.cash_collected_paise, d.cash_handed_in_at,
         o.order_number, o.status, o.payment_method, o.payment_status,
         o.total_paise, o.slot_snapshot, o.delivery_address_snapshot, o.customer_notes,
         cu.name AS customer_name, cu.phone AS customer_phone,
         (SELECT jsonb_agg(jsonb_build_object('name', oi.product_name_snapshot, 'unit', oi.product_unit_snapshot, 'quantity', oi.quantity))
          FROM order_items oi WHERE oi.order_id = o.id) AS items
       FROM deliveries d
       JOIN orders o ON o.id = d.order_id
       JOIN users cu ON cu.id = o.customer_id
       WHERE d.partner_id = $1 AND d.is_current = TRUE
       ORDER BY
         CASE WHEN o.status IN ('PACKED', 'OUT_FOR_DELIVERY') THEN 0 ELSE 1 END,
         d.assigned_at DESC`,
      [partnerId],
    );
    return res.rows;
  }

  async pickup(partner: AuthUser, orderId: string) {
    const outcome = await this.db.withTransaction(async (client) => {
      const dRes = await client.query(
        `SELECT * FROM deliveries WHERE order_id = $1 AND is_current = TRUE FOR UPDATE`,
        [orderId],
      );
      const delivery = dRes.rows[0];
      if (!delivery) throw new NotFoundException("Delivery assignment not found");
      if (delivery.partner_id !== partner.id) throw new ForbiddenException("Order not assigned to you");

      const oRes = await client.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
      const order = oRes.rows[0];
      if (order.status !== "PACKED") {
        throw new BadRequestException(`Order must be PACKED before pickup (current: ${order.status})`);
      }

      await client.query(
        `UPDATE deliveries SET picked_up_at = NOW(), out_for_delivery_at = NOW() WHERE id = $1`,
        [delivery.id],
      );
      await client.query(
        `UPDATE orders SET status = 'OUT_FOR_DELIVERY', out_for_delivery_at = NOW() WHERE id = $1`,
        [orderId],
      );
      await client.query(
        `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by_user_id, changed_by_role, note)
         VALUES ($1, 'PACKED', 'OUT_FOR_DELIVERY', $2, 'DELIVERY_PARTNER', 'Picked up by delivery partner')`,
        [orderId, partner.id],
      );

      return { orderId, customerId: order.customer_id, orderNumber: order.order_number };
    });

    await this.notifications.notifyUserOrderEvent({
      userId: outcome.customerId,
      orderId: outcome.orderId,
      eventType: "OUT_FOR_DELIVERY",
      title: `Out for delivery: ${outcome.orderNumber}`,
      body: "Your fresh produce is on the way. Share your 4-digit OTP on arrival.",
    });

    return { status: "OUT_FOR_DELIVERY", orderId };
  }

  async completeDelivery(partner: AuthUser, orderId: string, dto: CompleteDeliveryDto) {
    const outcome = await this.db.withTransaction(async (client) => {
      const dRes = await client.query(
        `SELECT * FROM deliveries WHERE order_id = $1 AND is_current = TRUE FOR UPDATE`,
        [orderId],
      );
      const delivery = dRes.rows[0];
      if (!delivery) throw new NotFoundException("Delivery assignment not found");
      if (delivery.partner_id !== partner.id) throw new ForbiddenException("Order not assigned to you");

      const oRes = await client.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
      const order = oRes.rows[0];
      if (order.status !== "OUT_FOR_DELIVERY") {
        throw new BadRequestException(`Order must be OUT_FOR_DELIVERY (current: ${order.status})`);
      }

      const providedHash = hmacSha256Hex(dto.otp, this.cfg.otpHmacSecret);
      if (!order.delivery_otp_hash || !timingSafeEqualHex(order.delivery_otp_hash, providedHash)) {
        throw new UnauthorizedException("Invalid customer delivery OTP");
      }

      let cashCollectedPaise = 0;
      if (order.payment_method === "COD") {
        cashCollectedPaise = Number(dto.cashCollectedPaise ?? -1);
        if (cashCollectedPaise !== Number(order.total_paise)) {
          throw new BadRequestException(
            `COD cash collected must equal order total (${order.total_paise} paise)`,
          );
        }
        await client.query(
          `UPDATE payments SET status = 'PAID', paid_at = NOW(), gateway_ref = 'COD_CASH'
           WHERE order_id = $1 AND method = 'COD'`,
          [orderId],
        );
      }

      await client.query(
        `UPDATE deliveries SET
           delivered_at = NOW(),
           otp_verified_at = NOW(),
           cash_collected_paise = $1
         WHERE id = $2`,
        [cashCollectedPaise, delivery.id],
      );

      // Marking DELIVERED automatically moves order into v_admin_orders_delivered
      await client.query(
        `UPDATE orders SET
           status = 'DELIVERED',
           payment_status = CASE WHEN payment_method = 'COD' THEN 'PAID'::payment_status ELSE payment_status END,
           delivered_at = NOW()
         WHERE id = $1`,
        [orderId],
      );

      await client.query(
        `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by_user_id, changed_by_role, note)
         VALUES ($1, 'OUT_FOR_DELIVERY', 'DELIVERED', $2, 'DELIVERY_PARTNER', $3)`,
        [
          orderId,
          partner.id,
          order.payment_method === "COD"
            ? `Delivered with OTP; COD cash ₹${(cashCollectedPaise / 100).toFixed(2)} recorded`
            : "Delivered with customer OTP",
        ],
      );

      return {
        orderId,
        status: "DELIVERED",
        cashCollectedPaise,
        customerId: order.customer_id,
        orderNumber: order.order_number,
      };
    });

    await this.notifications.notifyUserOrderEvent({
      userId: outcome.customerId,
      orderId: outcome.orderId,
      eventType: "DELIVERED",
      title: `Delivered: ${outcome.orderNumber}`,
      body: "Thank you for ordering fresh with Green Bells!",
    });

    return {
      orderId: outcome.orderId,
      status: outcome.status,
      cashCollectedPaise: outcome.cashCollectedPaise,
    };
  }

  async failDelivery(partner: AuthUser, orderId: string, dto: FailDeliveryDto) {
    return this.db.withTransaction(async (client) => {
      const dRes = await client.query(
        `SELECT * FROM deliveries WHERE order_id = $1 AND is_current = TRUE FOR UPDATE`,
        [orderId],
      );
      const delivery = dRes.rows[0];
      if (!delivery) throw new NotFoundException("Delivery assignment not found");
      if (delivery.partner_id !== partner.id) throw new ForbiddenException("Order not assigned to you");

      const oRes = await client.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
      const order = oRes.rows[0];
      if (order.status !== "OUT_FOR_DELIVERY") {
        throw new BadRequestException("Only OUT_FOR_DELIVERY orders can be marked DELIVERY_FAILED");
      }

      await client.query(
        `UPDATE deliveries SET failed_at = NOW(), failure_reason = $1 WHERE id = $2`,
        [dto.reason.trim(), delivery.id],
      );
      await client.query(
        `UPDATE orders SET status = 'DELIVERY_FAILED', failed_at = NOW(), failure_reason = $1 WHERE id = $2`,
        [dto.reason.trim(), orderId],
      );
      await client.query(
        `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by_user_id, changed_by_role, note)
         VALUES ($1, 'OUT_FOR_DELIVERY', 'DELIVERY_FAILED', $2, 'DELIVERY_PARTNER', $3)`,
        [orderId, partner.id, dto.reason.trim()],
      );
      return { orderId, status: "DELIVERY_FAILED", reason: dto.reason.trim() };
    });
  }
}

@Controller("deliveries")
@Roles("DELIVERY_PARTNER")
export class DeliveryController {
  constructor(private readonly delivery: DeliveryService) {}

  @Get("mine")
  mine(@CurrentUser() partner: AuthUser) {
    return this.delivery.listPartnerOrders(partner.id);
  }

  @Post(":orderId/pickup")
  pickup(@CurrentUser() partner: AuthUser, @Param("orderId") orderId: string) {
    return this.delivery.pickup(partner, orderId);
  }

  @Post(":orderId/complete")
  complete(
    @CurrentUser() partner: AuthUser,
    @Param("orderId") orderId: string,
    @Body() dto: CompleteDeliveryDto,
  ) {
    return this.delivery.completeDelivery(partner, orderId, dto);
  }

  @Post(":orderId/fail")
  fail(
    @CurrentUser() partner: AuthUser,
    @Param("orderId") orderId: string,
    @Body() dto: FailDeliveryDto,
  ) {
    return this.delivery.failDelivery(partner, orderId, dto);
  }
}

@Module({ controllers: [DeliveryController], providers: [DeliveryService] })
export class DeliveryModule {}
