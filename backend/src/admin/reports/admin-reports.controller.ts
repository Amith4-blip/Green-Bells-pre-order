import { Controller, Get } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { Roles } from "../../common/roles";

@Controller("admin/reports")
@Roles("ADMIN")
export class AdminReportsController {
  constructor(private readonly db: DatabaseService) {}

  @Get("payments")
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
}
