import { Body, Controller, Get, NotFoundException, Param, Post } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { AuthUser, CurrentUser, Roles } from "../../common/roles";
import { CreatePartnerDto } from "./admin-partners.dto";

@Controller("admin")
@Roles("ADMIN")
export class AdminPartnersController {
  constructor(private readonly db: DatabaseService) {}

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
}
