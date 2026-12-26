import { Controller, Get } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { Roles } from "../../common/roles";

@Controller("admin/audit-logs")
@Roles("ADMIN")
export class AdminAuditController {
  constructor(private readonly db: DatabaseService) {}

  @Get()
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
