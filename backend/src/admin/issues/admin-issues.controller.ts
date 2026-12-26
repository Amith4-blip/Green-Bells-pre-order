import { Body, Controller, Get, NotFoundException, Param, Patch } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { AuthUser, CurrentUser, Roles } from "../../common/roles";
import { ResolveIssueDto } from "./admin-issues.dto";

@Controller("admin/issues")
@Roles("ADMIN")
export class AdminIssuesController {
  constructor(private readonly db: DatabaseService) {}

  @Get()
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

  @Patch(":id")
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
}
