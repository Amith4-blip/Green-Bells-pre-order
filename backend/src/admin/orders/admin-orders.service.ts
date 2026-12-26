import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { OrdersService } from "../../orders/orders.service";
import { AuthUser } from "../../common/roles";
import { canTransitionOrderStatus, OrderStatus } from "../../common/order-status.util";
import { AssignPartnerDto, UpdateOrderStatusDto } from "./admin-orders.dto";

@Injectable()
export class AdminOrdersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly orders: OrdersService,
  ) {}

  async listOrders(status?: string) {
    if (!status || status === "not_delivered") {
      const res = await this.db.query(`SELECT * FROM v_admin_orders_not_delivered`);
      return res.rows;
    }
    if (status === "delivered") {
      const res = await this.db.query(`SELECT * FROM v_admin_orders_delivered`);
      return res.rows;
    }
    const res = await this.db.query(
      `SELECT * FROM v_admin_orders_base WHERE status = $1 ORDER BY placed_at DESC`,
      [status.toUpperCase()],
    );
    return res.rows;
  }

  async updateStatus(admin: AuthUser, orderId: string, dto: UpdateOrderStatusDto) {
    return this.db.withTransaction(async (client) => {
      const curRes = await client.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
      const order = curRes.rows[0];
      if (!order) throw new NotFoundException("Order not found");
      if (!canTransitionOrderStatus(order.status as OrderStatus, dto.status)) {
        throw new BadRequestException(`Invalid transition: ${order.status} -> ${dto.status}`);
      }
      if (dto.status === "CONFIRMED" && order.payment_method === "ONLINE" && order.payment_status !== "PAID") {
        throw new BadRequestException("Online orders can only be confirmed via verified payment webhook");
      }

      if (dto.status === "CANCELLED") {
        await this.orders.restoreStockForOrderTx(client, orderId, admin.id);
        await client.query(
          `UPDATE delivery_slots SET reserved_orders = GREATEST(0, reserved_orders - 1) WHERE id = $1`,
          [order.delivery_slot_id],
        );
      }

      const updated = await client.query(
        `UPDATE orders SET
           status = $1::order_status,
           packed_at = CASE WHEN $1::order_status = 'PACKED' THEN COALESCE(packed_at, NOW()) ELSE packed_at END,
           confirmed_at = CASE WHEN $1::order_status = 'CONFIRMED' THEN COALESCE(confirmed_at, NOW()) ELSE confirmed_at END,
           out_for_delivery_at = CASE WHEN $1::order_status = 'OUT_FOR_DELIVERY' THEN NOW() ELSE out_for_delivery_at END,
           cancelled_at = CASE WHEN $1::order_status = 'CANCELLED' THEN NOW() ELSE cancelled_at END
         WHERE id = $2 RETURNING *`,
        [dto.status, orderId],
      );

      await client.query(
        `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by_user_id, changed_by_role, note)
         VALUES ($1, $2, $3, $4, 'ADMIN', $5)`,
        [orderId, order.status, dto.status, admin.id, dto.note ?? null],
      );
      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, entity_type, entity_id, before_state, after_state)
         VALUES ($1, 'ORDER_STATUS_UPDATE', 'order', $2, $3::jsonb, $4::jsonb)`,
        [admin.id, orderId, JSON.stringify({ status: order.status }), JSON.stringify({ status: dto.status })],
      );
      return updated.rows[0];
    });
  }

  async assignPartner(admin: AuthUser, orderId: string, dto: AssignPartnerDto) {
    return this.db.withTransaction(async (client) => {
      const orderRes = await client.query(`SELECT id, status FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
      if (!orderRes.rows[0]) throw new NotFoundException("Order not found");
      if (["DELIVERED", "CANCELLED"].includes(orderRes.rows[0].status)) {
        throw new BadRequestException("Cannot assign a partner to a closed order");
      }

      const partnerRes = await client.query(
        `SELECT id, name FROM users WHERE id = $1 AND role = 'DELIVERY_PARTNER' AND is_active = TRUE`,
        [dto.partnerId],
      );
      if (!partnerRes.rows[0]) throw new NotFoundException("Active delivery partner not found");

      const prev = await client.query(
        `SELECT COALESCE(MAX(attempt_number), 0)::int AS max_attempt FROM deliveries WHERE order_id = $1`,
        [orderId],
      );
      await client.query(
        `UPDATE deliveries SET is_current = FALSE WHERE order_id = $1 AND is_current = TRUE`,
        [orderId],
      );
      const inserted = await client.query(
        `INSERT INTO deliveries (order_id, attempt_number, is_current, partner_id, assigned_by_admin_id)
         VALUES ($1, $2, TRUE, $3, $4) RETURNING *`,
        [orderId, prev.rows[0].max_attempt + 1, dto.partnerId, admin.id],
      );
      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, entity_type, entity_id, after_state)
         VALUES ($1, 'ASSIGN_PARTNER', 'order', $2, $3::jsonb)`,
        [admin.id, orderId, JSON.stringify({ partnerId: dto.partnerId, deliveryId: inserted.rows[0].id })],
      );
      return inserted.rows[0];
    });
  }
}
