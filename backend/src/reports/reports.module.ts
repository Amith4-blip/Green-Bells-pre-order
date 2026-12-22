import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { IsIn, IsOptional, IsString, IsUUID, Matches } from "class-validator";
import { DatabaseService } from "../database/database.service";
import { OrdersModule, OrdersService } from "../orders/orders.module";
import { AuthUser, CurrentUser, Roles } from "../common/roles";
import { canTransitionOrderStatus, OrderStatus } from "../common/order-status.util";

class UpdateStatusDto {
  @IsIn(["CONFIRMED", "PACKED", "OUT_FOR_DELIVERY", "CANCELLED"])
  status: OrderStatus;

  @IsOptional()
  @IsString()
  note?: string;
}

class AssignPartnerDto {
  @IsUUID()
  partnerId: string;
}

class CreatePartnerDto {
  @IsString() name: string;
  @Matches(/^\+[1-9][0-9]{7,14}$/) phone: string;
}

class ResolveIssueDto {
  @IsIn(["APPROVED_REFUND", "APPROVED_REPLACEMENT", "REJECTED", "RESOLVED"])
  status: "APPROVED_REFUND" | "APPROVED_REPLACEMENT" | "REJECTED" | "RESOLVED";

  @IsOptional() @IsString() adminNote?: string;
}

@Controller("admin")
@Roles("ADMIN")
export class ReportsController {
  constructor(
    private readonly db: DatabaseService,
    private readonly orders: OrdersService,
  ) {}

  /**
   * Lists orders for Admin:
   * - ?status=not_delivered  -> v_admin_orders_not_delivered
   * - ?status=delivered      -> v_admin_orders_delivered
   * - ?status=PLACED|...     -> filtered v_admin_orders_base
   */
  @Get("orders")
  async listOrders(@Query("status") status?: string) {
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

  @Post("orders/:id/status")
  async updateStatus(
    @CurrentUser() admin: AuthUser,
    @Param("id") orderId: string,
    @Body() dto: UpdateStatusDto,
  ) {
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

  @Post("orders/:id/assign-partner")
  async assignPartner(
    @CurrentUser() admin: AuthUser,
    @Param("id") orderId: string,
    @Body() dto: AssignPartnerDto,
  ) {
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

  @Post("deliveries/:id/settle-cash")
  async settleCash(@CurrentUser() admin: AuthUser, @Param("id") deliveryId: string) {
    return this.db.withTransaction(async (client) => {
      const res = await client.query(
        `UPDATE deliveries SET cash_handed_in_at = NOW(), cash_handed_in_to_admin_id = $1
         WHERE id = $2 AND cash_collected_paise > 0 AND cash_handed_in_at IS NULL
         RETURNING *`,
        [admin.id, deliveryId],
      );
      if (!res.rows[0]) throw new NotFoundException("No unsettled COD cash found for this delivery");
      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, entity_type, entity_id, after_state)
         VALUES ($1, 'COD_CASH_SETTLED', 'delivery', $2, $3::jsonb)`,
        [admin.id, deliveryId, JSON.stringify({ cashCollectedPaise: res.rows[0].cash_collected_paise })],
      );
      return res.rows[0];
    });
  }

  @Get("partners")
  async listPartners() {
    const res = await this.db.query(
      `SELECT u.id, u.name, u.phone, u.is_active, u.created_at,
         COALESCE(SUM(CASE WHEN d.cash_collected_paise > 0 AND d.cash_handed_in_at IS NULL THEN d.cash_collected_paise ELSE 0 END), 0)::bigint AS unsettled_cash_paise,
         COUNT(CASE WHEN d.is_current = TRUE AND d.delivered_at IS NULL AND d.failed_at IS NULL THEN 1 END)::int AS active_deliveries
       FROM users u
       LEFT JOIN deliveries d ON d.partner_id = u.id
       WHERE u.role = 'DELIVERY_PARTNER'
       GROUP BY u.id
       ORDER BY u.name ASC`,
    );
    return res.rows;
  }

  @Post("partners")
  async createPartner(@CurrentUser() admin: AuthUser, @Body() dto: CreatePartnerDto) {
    return this.db.withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO users (role, name, phone) VALUES ('DELIVERY_PARTNER', $1, $2) RETURNING id, role, name, phone, is_active, created_at`,
        [dto.name.trim(), dto.phone],
      );
      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, entity_type, entity_id, after_state)
         VALUES ($1, 'PARTNER_CREATE', 'user', $2, $3::jsonb)`,
        [admin.id, res.rows[0].id, JSON.stringify(res.rows[0])],
      );
      return res.rows[0];
    });
  }

  @Get("reports/payments")
  async paymentReports() {
    const [byMethodStatus, codUnsettled] = await Promise.all([
      this.db.query(
        `SELECT
           payment_method,
           payment_status,
           COUNT(*)::int AS order_count,
           COALESCE(SUM(total_paise), 0)::bigint AS total_paise
         FROM orders
         WHERE status <> 'CANCELLED'
         GROUP BY payment_method, payment_status
         ORDER BY payment_method, payment_status`,
      ),
      this.db.query(
        `SELECT COALESCE(SUM(cash_collected_paise), 0)::bigint AS unsettled_cod_paise
         FROM deliveries
         WHERE cash_collected_paise > 0 AND cash_handed_in_at IS NULL`,
      ),
    ]);
    return {
      breakdown: byMethodStatus.rows,
      unsettledCodPaise: Number(codUnsettled.rows[0]?.unsettled_cod_paise ?? 0),
    };
  }

  @Get("issues")
  async listIssues() {
    const res = await this.db.query(
      `SELECT oi.*, o.order_number, cu.name AS customer_name, cu.phone AS customer_phone
       FROM order_issues oi
       JOIN orders o ON o.id = oi.order_id
       JOIN users cu ON cu.id = oi.customer_id
       ORDER BY oi.created_at DESC`,
    );
    return res.rows;
  }

  @Patch("issues/:id")
  async resolveIssue(
    @CurrentUser() admin: AuthUser,
    @Param("id") id: string,
    @Body() dto: ResolveIssueDto,
  ) {
    const res = await this.db.query(
      `UPDATE order_issues SET
         status = $1, admin_note = $2, resolved_by_admin_id = $3, resolved_at = NOW()
       WHERE id = $4 RETURNING *`,
      [dto.status, dto.adminNote ?? null, admin.id, id],
    );
    if (!res.rows[0]) throw new NotFoundException("Issue not found");
    return res.rows[0];
  }

  @Get("audit-logs")
  async auditLogs() {
    const res = await this.db.query(
      `SELECT l.*, u.name AS admin_name, u.email AS admin_email
       FROM admin_audit_logs l
       JOIN users u ON u.id = l.admin_user_id
       ORDER BY l.created_at DESC
       LIMIT 200`,
    );
    return res.rows;
  }
}

@Module({ imports: [OrdersModule], controllers: [ReportsController] })
export class ReportsModule {}
