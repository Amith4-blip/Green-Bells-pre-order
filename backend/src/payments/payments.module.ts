import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Headers,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Req,
  UnauthorizedException,
} from "@nestjs/common";
import { Request } from "express";
import Razorpay from "razorpay";
import { DatabaseService } from "../database/database.service";
import { OrdersModule, OrdersService } from "../orders/orders.module";
import { NotificationsService } from "../notifications/notifications.service";
import { AuthUser, CurrentUser, Public, Roles } from "../common/roles";
import { verifyRazorpayWebhookSignature } from "../common/crypto.util";
import { loadConfig } from "../config/env";

@Injectable()
export class PaymentsService {
  private readonly cfg = loadConfig();
  private readonly razorpay: Razorpay | null;

  constructor(
    private readonly db: DatabaseService,
    private readonly orders: OrdersService,
    private readonly notifications: NotificationsService,
  ) {
    this.razorpay =
      this.cfg.razorpayKeyId && this.cfg.razorpayKeySecret
        ? new Razorpay({
            key_id: this.cfg.razorpayKeyId,
            key_secret: this.cfg.razorpayKeySecret,
          })
        : null;
  }

  /**
   * Handles Razorpay webhooks ONLY when HMAC-SHA256 signature matches rawBody.
   * Deduplicates strictly on (gateway, event_id) so retries never double-confirm or double-deduct stock.
   */
  async handleRazorpayWebhook(
    rawBody: Buffer,
    signatureHeader: string | undefined,
    eventIdHeader: string | undefined,
  ) {
    const validSig = verifyRazorpayWebhookSignature(
      rawBody,
      signatureHeader,
      this.cfg.razorpayWebhookSecret,
    );
    if (!validSig) {
      throw new UnauthorizedException("Invalid Razorpay webhook signature");
    }

    const payload = JSON.parse(rawBody.toString("utf8"));
    const eventType: string = payload.event ?? "unknown";
    const eventId: string =
      eventIdHeader ||
      `${eventType}:${payload.payload?.payment?.entity?.id ?? Date.now()}`;

    const outcome = await this.db.withTransaction(async (client) => {
      // Idempotency guard: insert once; if already seen, stop immediately.
      const insertEvt = await client.query(
        `INSERT INTO payment_webhook_events (gateway, event_id, event_type, signature_verified, payload, processing_status)
         VALUES ('RAZORPAY', $1, $2, TRUE, $3::jsonb, 'RECEIVED')
         ON CONFLICT (gateway, event_id) DO NOTHING
         RETURNING id`,
        [eventId, eventType, JSON.stringify(payload)],
      );
      if (insertEvt.rows.length === 0) {
        return { duplicate: true, eventId };
      }
      const webhookRowId = insertEvt.rows[0].id;

      const entity = payload.payload?.payment?.entity;
      const gatewayOrderId: string | undefined = entity?.order_id;
      const gatewayPaymentId: string | undefined = entity?.id;

      if (!gatewayOrderId) {
        await client.query(
          `UPDATE payment_webhook_events SET processing_status = 'IGNORED', processed_at = NOW() WHERE id = $1`,
          [webhookRowId],
        );
        return { duplicate: false, ignored: true };
      }

      const payRes = await client.query(
        `SELECT * FROM payments WHERE gateway_order_id = $1 FOR UPDATE`,
        [gatewayOrderId],
      );
      const payment = payRes.rows[0];
      if (!payment) {
        await client.query(
          `UPDATE payment_webhook_events SET processing_status = 'IGNORED', error_message = 'Order not found', processed_at = NOW() WHERE id = $1`,
          [webhookRowId],
        );
        return { duplicate: false, ignored: true };
      }

      if (eventType === "payment.captured") {
        // Guard against tampered amount mismatch
        if (Number(entity.amount) !== Number(payment.amount_paise)) {
          await client.query(
            `UPDATE payment_webhook_events SET processing_status = 'FAILED', error_message = 'Amount mismatch', processed_at = NOW() WHERE id = $1`,
            [webhookRowId],
          );
          throw new BadRequestException("Webhook payment amount does not match order total");
        }

        await client.query(
          `UPDATE payments SET
             status = 'PAID',
             gateway_payment_id = $1,
             gateway_ref = $2,
             paid_at = COALESCE(paid_at, NOW()),
             metadata = metadata || $3::jsonb
           WHERE id = $4`,
          [gatewayPaymentId ?? null, entity.method ?? null, JSON.stringify({ eventId }), payment.id],
        );

        const orderRes = await client.query(
          `SELECT id, customer_id, order_number, status FROM orders WHERE id = $1 FOR UPDATE`,
          [payment.order_id],
        );
        const order = orderRes.rows[0];

        if (order.status === "PLACED") {
          await this.orders.deductStockForOrderTx(client, order.id, null);
          await client.query(
            `UPDATE orders SET status = 'CONFIRMED', payment_status = 'PAID', confirmed_at = NOW() WHERE id = $1`,
            [order.id],
          );
          await client.query(
            `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by_role, note)
             VALUES ($1, 'PLACED', 'CONFIRMED', 'SYSTEM', $2)`,
            [order.id, `Confirmed by verified Razorpay webhook (${gatewayPaymentId})`],
          );
        } else {
          await client.query(`UPDATE orders SET payment_status = 'PAID' WHERE id = $1`, [order.id]);
        }

        await client.query(
          `UPDATE payment_webhook_events SET processing_status = 'PROCESSED', processed_at = NOW() WHERE id = $1`,
          [webhookRowId],
        );
        return { duplicate: false, processed: true, orderId: order.id, customerId: order.customer_id, orderNumber: order.order_number };
      }

      if (eventType === "payment.failed") {
        await client.query(
          `UPDATE payments SET status = 'FAILED', gateway_payment_id = COALESCE($1, gateway_payment_id) WHERE id = $2 AND status = 'PENDING'`,
          [gatewayPaymentId ?? null, payment.id],
        );
        await client.query(
          `UPDATE orders SET payment_status = 'FAILED' WHERE id = $1 AND payment_status = 'PENDING'`,
          [payment.order_id],
        );
        await client.query(
          `UPDATE payment_webhook_events SET processing_status = 'PROCESSED', processed_at = NOW() WHERE id = $1`,
          [webhookRowId],
        );
        return { duplicate: false, processed: true };
      }

      await client.query(
        `UPDATE payment_webhook_events SET processing_status = 'IGNORED', processed_at = NOW() WHERE id = $1`,
        [webhookRowId],
      );
      return { duplicate: false, ignored: true };
    });

    if ("customerId" in outcome && outcome.customerId && outcome.orderId) {
      await this.notifications.notifyUserOrderEvent({
        userId: outcome.customerId,
        orderId: outcome.orderId,
        eventType: "PAYMENT_CAPTURED",
        title: `Payment received for ${outcome.orderNumber}`,
        body: "Your online payment is verified and your order is confirmed!",
      });
    }

    return outcome;
  }

  async retryPayment(user: AuthUser, orderId: string) {
    const orderRes = await this.db.query(`SELECT * FROM orders WHERE id = $1`, [orderId]);
    const order = orderRes.rows[0];
    if (!order) throw new NotFoundException("Order not found");
    if (order.customer_id !== user.id) throw new ForbiddenException("Not your order");
    if (order.payment_method !== "ONLINE") throw new BadRequestException("Not an online payment order");
    if (order.payment_status === "PAID") throw new BadRequestException("Order is already paid");
    if (order.status === "CANCELLED") throw new BadRequestException("Order is cancelled");
    if (!this.razorpay) throw new BadRequestException("Razorpay is not configured");

    const rpOrder = await this.razorpay.orders.create({
      amount: Number(order.total_paise),
      currency: "INR",
      receipt: `${order.order_number}-R`,
      notes: { orderId: order.id },
    });

    const pay = await this.db.query(
      `INSERT INTO payments (order_id, method, gateway, status, amount_paise, gateway_order_id)
       VALUES ($1, 'ONLINE', 'RAZORPAY', 'PENDING', $2, $3) RETURNING *`,
      [order.id, order.total_paise, rpOrder.id],
    );
    return {
      payment: pay.rows[0],
      razorpayOrder: {
        id: rpOrder.id,
        amount: Number(rpOrder.amount),
        currency: rpOrder.currency,
        keyId: this.cfg.razorpayKeyId,
      },
    };
  }
}

@Controller("payments")
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Public()
  @Post("webhook")
  webhook(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers("x-razorpay-signature") signature?: string,
    @Headers("x-razorpay-event-id") eventId?: string,
  ) {
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));
    return this.payments.handleRazorpayWebhook(rawBody, signature, eventId);
  }

  @Roles("CUSTOMER")
  @Post(":orderId/retry")
  retry(@CurrentUser() user: AuthUser, @Param("orderId") orderId: string) {
    return this.payments.retryPayment(user, orderId);
  }
}

@Module({
  imports: [OrdersModule],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
