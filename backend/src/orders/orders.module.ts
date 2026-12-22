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
} from "@nestjs/common";
import { IsIn, IsOptional, IsString, IsUUID } from "class-validator";
import Razorpay from "razorpay";
import { PoolClient } from "pg";
import { DatabaseService } from "../database/database.service";
import { NotificationsService } from "../notifications/notifications.service";
import { AuthUser, CurrentUser, Roles } from "../common/roles";
import { calculateOrderPricing } from "../common/pricing.util";
import { canCustomerCancel, canTransitionOrderStatus, OrderStatus } from "../common/order-status.util";
import { generateNumericOtp, hmacSha256Hex } from "../common/crypto.util";
import { loadConfig } from "../config/env";

class PlaceOrderDto {
  @IsUUID() addressId: string;
  @IsUUID() deliverySlotId: string;
  @IsIn(["COD", "ONLINE"]) paymentMethod: "COD" | "ONLINE";
  @IsOptional() @IsString() customerNotes?: string;
}

class CancelOrderDto {
  @IsOptional() @IsString() reason?: string;
}

class ReportIssueDto {
  @IsOptional() @IsUUID() orderItemId?: string;
  @IsIn(["DAMAGED", "STALE", "MISSING", "OTHER"]) issueType: "DAMAGED" | "STALE" | "MISSING" | "OTHER";
  @IsString() description: string;
  @IsOptional() @IsString() photoUrl?: string;
}

@Injectable()
export class OrdersService {
  private readonly cfg = loadConfig();
  private readonly razorpay: Razorpay | null;

  constructor(
    private readonly db: DatabaseService,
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

  /** Deducts product stock once inside an active DB transaction using row locks. */
  async deductStockForOrderTx(client: PoolClient, orderId: string, actorUserId: string | null) {
    const orderRes = await client.query<{ stock_deducted: boolean }>(
      `SELECT stock_deducted FROM orders WHERE id = $1 FOR UPDATE`,
      [orderId],
    );
    if (!orderRes.rows[0] || orderRes.rows[0].stock_deducted) return;

    const itemsRes = await client.query<{ product_id: string; quantity: number; product_name_snapshot: string }>(
      `SELECT product_id, quantity, product_name_snapshot FROM order_items WHERE order_id = $1 ORDER BY product_id`,
      [orderId],
    );

    for (const item of itemsRes.rows) {
      const prodRes = await client.query<{ stock_qty: number }>(
        `SELECT stock_qty FROM products WHERE id = $1 FOR UPDATE`,
        [item.product_id],
      );
      const currentStock = Number(prodRes.rows[0]?.stock_qty ?? 0);
      if (currentStock < item.quantity) {
        throw new BadRequestException(
          `Insufficient stock for "${item.product_name_snapshot}" (available: ${currentStock})`,
        );
      }
      const nextStock = currentStock - item.quantity;
      await client.query(`UPDATE products SET stock_qty = $1 WHERE id = $2`, [nextStock, item.product_id]);
      await client.query(
        `INSERT INTO stock_movements (product_id, order_id, delta_qty, balance_after, reason, actor_user_id, note)
         VALUES ($1, $2, $3, $4, 'ORDER_CONFIRM', $5, 'Stock deducted on order confirmation')`,
        [item.product_id, orderId, -item.quantity, nextStock, actorUserId],
      );
    }

    await client.query(`UPDATE orders SET stock_deducted = TRUE WHERE id = $1`, [orderId]);
  }

  /** Restores product stock once inside an active DB transaction when an order is cancelled. */
  async restoreStockForOrderTx(client: PoolClient, orderId: string, actorUserId: string | null) {
    const orderRes = await client.query<{ stock_deducted: boolean }>(
      `SELECT stock_deducted FROM orders WHERE id = $1 FOR UPDATE`,
      [orderId],
    );
    if (!orderRes.rows[0] || !orderRes.rows[0].stock_deducted) return;

    const itemsRes = await client.query<{ product_id: string; quantity: number }>(
      `SELECT product_id, quantity FROM order_items WHERE order_id = $1 ORDER BY product_id`,
      [orderId],
    );

    for (const item of itemsRes.rows) {
      const prodRes = await client.query<{ stock_qty: number }>(
        `UPDATE products SET stock_qty = stock_qty + $1 WHERE id = $2 RETURNING stock_qty`,
        [item.quantity, item.product_id],
      );
      await client.query(
        `INSERT INTO stock_movements (product_id, order_id, delta_qty, balance_after, reason, actor_user_id, note)
         VALUES ($1, $2, $3, $4, 'ORDER_CANCEL_RESTORE', $5, 'Stock returned on cancellation')`,
        [item.product_id, orderId, item.quantity, prodRes.rows[0].stock_qty, actorUserId],
      );
    }

    await client.query(`UPDATE orders SET stock_deducted = FALSE WHERE id = $1`, [orderId]);
  }

  async placeOrder(user: AuthUser, dto: PlaceOrderDto) {
    const deliveryOtp = generateNumericOtp(4);
    const deliveryOtpHash = hmacSha256Hex(deliveryOtp, this.cfg.otpHmacSecret);

    const result = await this.db.withTransaction(async (client) => {
      // 1. Validate saved address belongs to customer
      const addrRes = await client.query(
        `SELECT * FROM addresses WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`,
        [dto.addressId, user.id],
      );
      const addr = addrRes.rows[0];
      if (!addr) throw new BadRequestException("Selected delivery address not found");

      // 2. Lock & reserve delivery slot capacity
      const slotRes = await client.query(
        `SELECT * FROM delivery_slots WHERE id = $1 AND is_active = TRUE FOR UPDATE`,
        [dto.deliverySlotId],
      );
      const slot = slotRes.rows[0];
      if (!slot) throw new BadRequestException("Delivery slot not found or inactive");
      if (Number(slot.reserved_orders) >= Number(slot.max_orders)) {
        throw new BadRequestException("Selected delivery slot is full");
      }

      // 3. Load customer cart and lock product rows
      const cartRes = await client.query(
        `SELECT ci.product_id, ci.quantity FROM cart_items ci WHERE ci.user_id = $1 ORDER BY ci.product_id`,
        [user.id],
      );
      if (cartRes.rows.length === 0) {
        throw new BadRequestException("Cart is empty");
      }

      const productIds = cartRes.rows.map((r) => r.product_id);
      const prodRes = await client.query(
        `SELECT p.*, f.name AS farmer_name, f.village AS farmer_village,
                (SELECT pi.url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS image_url
         FROM products p
         JOIN farmers f ON f.id = p.farmer_id
         WHERE p.id = ANY($1::uuid[])
         ORDER BY p.id
         FOR UPDATE OF p`,
        [productIds],
      );

      const prodMap = new Map(prodRes.rows.map((p) => [p.id, p]));
      const inputLines = cartRes.rows.map((c) => {
        const p = prodMap.get(c.product_id);
        if (!p || !p.is_active || p.deleted_at) {
          throw new BadRequestException("One or more products in your cart are no longer available");
        }
        if (Number(p.stock_qty) < Number(c.quantity)) {
          throw new BadRequestException(`Insufficient stock for "${p.name}" (available: ${p.stock_qty})`);
        }
        return {
          product: p,
          quantity: Number(c.quantity),
          unitMrpPaise: Number(p.price_paise),
          offerPercent: Number(p.offer_percent),
        };
      });

      // 4. Server-calculated totals (never trusts client prices)
      const pricing = calculateOrderPricing(inputLines, {
        freeDeliveryThresholdPaise: this.cfg.freeDeliveryThresholdPaise,
        deliveryFeePaise: this.cfg.deliveryFeePaise,
      });

      const initialStatus: OrderStatus = dto.paymentMethod === "COD" ? "CONFIRMED" : "PLACED";
      const addressSnapshot = {
        label: addr.label,
        recipientName: addr.recipient_name,
        recipientPhone: addr.recipient_phone,
        line1: addr.line1,
        line2: addr.line2,
        landmark: addr.landmark,
        city: addr.city,
        state: addr.state,
        pincode: addr.pincode,
      };
      const slotSnapshot = {
        slotDate: slot.slot_date,
        label: slot.label,
        startTime: slot.start_time,
        endTime: slot.end_time,
      };

      const orderRes = await client.query(
        `INSERT INTO orders (
           customer_id, address_id, delivery_address_snapshot, delivery_slot_id, slot_snapshot,
           status, payment_method, payment_status,
           subtotal_paise, discount_paise, delivery_fee_paise, total_paise,
           delivery_otp_hash, delivery_otp_expires_at, customer_notes,
           confirmed_at
         ) VALUES (
           $1,$2,$3::jsonb,$4,$5::jsonb,
           $6::order_status,$7,'PENDING',
           $8,$9,$10,$11,
           $12, NOW() + INTERVAL '7 days', $13,
           CASE WHEN $6::order_status = 'CONFIRMED' THEN NOW() ELSE NULL END
         ) RETURNING *`,
        [
          user.id,
          addr.id,
          JSON.stringify(addressSnapshot),
          slot.id,
          JSON.stringify(slotSnapshot),
          initialStatus,
          dto.paymentMethod,
          pricing.subtotalPaise,
          pricing.discountPaise,
          pricing.deliveryFeePaise,
          pricing.totalPaise,
          deliveryOtpHash,
          dto.customerNotes?.trim() ?? null,
        ],
      );
      const order = orderRes.rows[0];

      // 5. Lock item price, offer, product name, unit and farmer snapshot
      for (let i = 0; i < inputLines.length; i++) {
        const line = inputLines[i];
        const priced = pricing.lines[i];
        await client.query(
          `INSERT INTO order_items (
             order_id, product_id, farmer_id,
             product_name_snapshot, product_unit_snapshot, product_image_url_snapshot,
             farmer_name_snapshot, farmer_village_snapshot,
             unit_mrp_paise, offer_percent_snapshot, unit_price_paise, quantity, line_total_paise
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
          [
            order.id,
            line.product.id,
            line.product.farmer_id,
            line.product.name,
            line.product.unit,
            line.product.image_url,
            line.product.farmer_name,
            line.product.farmer_village,
            priced.unitMrpPaise,
            priced.offerPercent,
            priced.unitPricePaise,
            priced.quantity,
            priced.lineTotalPaise,
          ],
        );
      }

      // 6. Status history + reserve slot + clear cart
      await client.query(
        `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by_user_id, changed_by_role, note)
         VALUES ($1, NULL, $2, $3, 'CUSTOMER', $4)`,
        [
          order.id,
          initialStatus,
          user.id,
          dto.paymentMethod === "COD"
            ? "COD order confirmed immediately"
            : "Order placed; awaiting verified online payment webhook",
        ],
      );

      await client.query(
        `UPDATE delivery_slots SET reserved_orders = reserved_orders + 1 WHERE id = $1`,
        [slot.id],
      );

      // 7. Create pending payment row
      const paymentRes = await client.query(
        `INSERT INTO payments (order_id, method, gateway, status, amount_paise)
         VALUES ($1, $2, $3, 'PENDING', $4) RETURNING *`,
        [order.id, dto.paymentMethod, dto.paymentMethod === "ONLINE" ? "RAZORPAY" : "COD", pricing.totalPaise],
      );

      // 8. Deduct stock immediately ONLY for COD (already CONFIRMED).
      //    ONLINE orders deduct stock inside the verified payment.captured webhook!
      if (dto.paymentMethod === "COD") {
        await this.deductStockForOrderTx(client, order.id, user.id);
      }

      await client.query(`DELETE FROM cart_items WHERE user_id = $1`, [user.id]);

      return { order, payment: paymentRes.rows[0] };
    });

    // Create Razorpay order outside the DB transaction if ONLINE
    let razorpayOrder: { id: string; amount: number; currency: string; keyId: string } | null = null;
    if (dto.paymentMethod === "ONLINE") {
      if (!this.razorpay) {
        razorpayOrder = null; // Dev mode without Razorpay credentials
      } else {
        const rpOrder = await this.razorpay.orders.create({
          amount: Number(result.order.total_paise),
          currency: "INR",
          receipt: result.order.order_number,
          notes: { orderId: result.order.id },
        });
        await this.db.query(
          `UPDATE payments SET gateway_order_id = $1 WHERE id = $2`,
          [rpOrder.id, result.payment.id],
        );
        razorpayOrder = {
          id: rpOrder.id,
          amount: Number(rpOrder.amount),
          currency: rpOrder.currency,
          keyId: this.cfg.razorpayKeyId,
        };
      }
    }

    await this.notifications.notifyUserOrderEvent({
      userId: user.id,
      orderId: result.order.id,
      eventType: dto.paymentMethod === "COD" ? "ORDER_CONFIRMED" : "ORDER_PLACED",
      title: `Order ${result.order.order_number}`,
      body:
        dto.paymentMethod === "COD"
          ? "Your Cash on Delivery order is confirmed!"
          : "Order placed. Complete online payment to confirm.",
    });

    return {
      order: result.order,
      payment: result.payment,
      razorpayOrder,
      ...(this.cfg.nodeEnv !== "production" ? { devDeliveryOtp: deliveryOtp } : {}),
    };
  }

  async listCustomerOrders(userId: string) {
    const res = await this.db.query(
      `SELECT o.*,
              (SELECT jsonb_agg(oi.* ORDER BY oi.created_at) FROM order_items oi WHERE oi.order_id = o.id) AS items
       FROM orders o
       WHERE o.customer_id = $1
       ORDER BY o.created_at DESC`,
      [userId],
    );
    return res.rows;
  }

  async getOrderById(user: AuthUser, orderId: string) {
    const res = await this.db.query(`SELECT * FROM orders WHERE id = $1`, [orderId]);
    const order = res.rows[0];
    if (!order) throw new NotFoundException("Order not found");
    if (user.role === "CUSTOMER" && order.customer_id !== user.id) {
      throw new ForbiddenException("Cannot view another customer's order");
    }
    if (user.role === "DELIVERY_PARTNER") {
      throw new ForbiddenException("Use /deliveries/mine to view assigned orders");
    }

    const [itemsRes, historyRes, paymentsRes, deliveryRes] = await Promise.all([
      this.db.query(`SELECT * FROM order_items WHERE order_id = $1 ORDER BY created_at`, [orderId]),
      this.db.query(`SELECT * FROM order_status_history WHERE order_id = $1 ORDER BY created_at`, [orderId]),
      this.db.query(`SELECT * FROM payments WHERE order_id = $1 ORDER BY created_at DESC`, [orderId]),
      this.db.query(
        `SELECT d.*, u.name AS partner_name, u.phone AS partner_phone
         FROM deliveries d JOIN users u ON u.id = d.partner_id
         WHERE d.order_id = $1 AND d.is_current = TRUE`,
        [orderId],
      ),
    ]);

    const { delivery_otp_hash: _hidden, ...safeOrder } = order;
    return {
      ...safeOrder,
      items: itemsRes.rows,
      history: historyRes.rows,
      payments: paymentsRes.rows,
      delivery: deliveryRes.rows[0] ?? null,
    };
  }

  async cancelOrder(user: AuthUser, orderId: string, dto: CancelOrderDto) {
    return this.db.withTransaction(async (client) => {
      const res = await client.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
      const order = res.rows[0];
      if (!order) throw new NotFoundException("Order not found");

      if (user.role === "CUSTOMER") {
        if (order.customer_id !== user.id) throw new ForbiddenException("Not your order");
        if (!canCustomerCancel(order.status as OrderStatus)) {
          throw new BadRequestException("Orders can only be cancelled before packing");
        }
      } else if (user.role !== "ADMIN") {
        throw new ForbiddenException("Only customer or admin can cancel an order");
      }

      if (!canTransitionOrderStatus(order.status as OrderStatus, "CANCELLED")) {
        throw new BadRequestException(`Cannot cancel order in status ${order.status}`);
      }

      await this.restoreStockForOrderTx(client, orderId, user.id);

      await client.query(
        `UPDATE delivery_slots SET reserved_orders = GREATEST(0, reserved_orders - 1) WHERE id = $1`,
        [order.delivery_slot_id],
      );

      const updated = await client.query(
        `UPDATE orders SET
           status = 'CANCELLED',
           cancelled_at = NOW(),
           cancelled_by_user_id = $1,
           cancellation_reason = $2
         WHERE id = $3 RETURNING *`,
        [user.id, dto.reason?.trim() ?? null, orderId],
      );

      await client.query(
        `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by_user_id, changed_by_role, note)
         VALUES ($1, $2, 'CANCELLED', $3, $4, $5)`,
        [orderId, order.status, user.id, user.role, dto.reason ?? "Cancelled"],
      );

      return updated.rows[0];
    });
  }

  async reportIssue(user: AuthUser, orderId: string, dto: ReportIssueDto) {
    const orderRes = await this.db.query(`SELECT id, customer_id FROM orders WHERE id = $1`, [orderId]);
    const order = orderRes.rows[0];
    if (!order) throw new NotFoundException("Order not found");
    if (order.customer_id !== user.id) throw new ForbiddenException("Not your order");

    const res = await this.db.query(
      `INSERT INTO order_issues (order_id, order_item_id, customer_id, issue_type, description, photo_url)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [orderId, dto.orderItemId ?? null, user.id, dto.issueType, dto.description.trim(), dto.photoUrl ?? null],
    );
    return res.rows[0];
  }
}

@Controller("orders")
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Roles("CUSTOMER")
  @Post()
  place(@CurrentUser() user: AuthUser, @Body() dto: PlaceOrderDto) {
    return this.orders.placeOrder(user, dto);
  }

  @Roles("CUSTOMER")
  @Get()
  listMine(@CurrentUser() user: AuthUser) {
    return this.orders.listCustomerOrders(user.id);
  }

  @Roles("CUSTOMER", "ADMIN")
  @Get(":id")
  getOne(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.orders.getOrderById(user, id);
  }

  @Roles("CUSTOMER", "ADMIN")
  @Post(":id/cancel")
  cancel(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() dto: CancelOrderDto) {
    return this.orders.cancelOrder(user, id, dto);
  }

  @Roles("CUSTOMER")
  @Post(":id/issues")
  issue(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() dto: ReportIssueDto) {
    return this.orders.reportIssue(user, id, dto);
  }
}

@Module({
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
