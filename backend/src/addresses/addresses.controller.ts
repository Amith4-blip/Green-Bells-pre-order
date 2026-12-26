import { Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post } from "@nestjs/common";
import { DatabaseService } from "../database/database.service";
import { AuthUser, CurrentUser, Roles } from "../common/roles";
import { UpsertAddressDto } from "./addresses.dto";

@Controller("addresses")
@Roles("CUSTOMER")
export class AddressesController {
  constructor(private readonly db: DatabaseService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser) {
    const res = await this.db.query(
      `SELECT id, label, recipient_name, recipient_phone, line1, line2, landmark, city, state, pincode, is_default, created_at
       FROM addresses WHERE user_id = $1 AND deleted_at IS NULL
       ORDER BY is_default DESC, created_at DESC`,
      [user.id],
    );
    return res.rows;
  }

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() dto: UpsertAddressDto) {
    return this.db.withTransaction(async (client) => {
      if (dto.isDefault) {
        await client.query(
          `UPDATE addresses SET is_default = FALSE WHERE user_id = $1 AND deleted_at IS NULL`,
          [user.id],
        );
      }
      const res = await client.query(
        `INSERT INTO addresses
           (user_id, label, recipient_name, recipient_phone, line1, line2, landmark, city, state, pincode, is_default)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING *`,
        [
          user.id,
          dto.label ?? "Home",
          dto.recipientName,
          dto.recipientPhone,
          dto.line1,
          dto.line2 ?? null,
          dto.landmark ?? null,
          dto.city,
          dto.state,
          dto.pincode,
          Boolean(dto.isDefault),
        ],
      );
      return res.rows[0];
    });
  }

  @Patch(":id")
  async update(
    @CurrentUser() user: AuthUser,
    @Param("id") id: string,
    @Body() dto: Partial<UpsertAddressDto>,
  ) {
    return this.db.withTransaction(async (client) => {
      const existing = await client.query(
        `SELECT * FROM addresses WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`,
        [id, user.id],
      );
      if (!existing.rows[0]) throw new NotFoundException("Address not found");
      if (dto.isDefault) {
        await client.query(
          `UPDATE addresses SET is_default = FALSE WHERE user_id = $1 AND deleted_at IS NULL`,
          [user.id],
        );
      }
      const cur = existing.rows[0];
      const res = await client.query(
        `UPDATE addresses SET
           label = $1, recipient_name = $2, recipient_phone = $3, line1 = $4, line2 = $5,
           landmark = $6, city = $7, state = $8, pincode = $9, is_default = $10
         WHERE id = $11 AND user_id = $12 RETURNING *`,
        [
          dto.label ?? cur.label,
          dto.recipientName ?? cur.recipient_name,
          dto.recipientPhone ?? cur.recipient_phone,
          dto.line1 ?? cur.line1,
          dto.line2 ?? cur.line2,
          dto.landmark ?? cur.landmark,
          dto.city ?? cur.city,
          dto.state ?? cur.state,
          dto.pincode ?? cur.pincode,
          dto.isDefault ?? cur.is_default,
          id,
          user.id,
        ],
      );
      return res.rows[0];
    });
  }

  @Delete(":id")
  async remove(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    const res = await this.db.query(
      `UPDATE addresses SET deleted_at = NOW(), is_default = FALSE
       WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL RETURNING id`,
      [id, user.id],
    );
    if (!res.rows[0]) throw new NotFoundException("Address not found");
    return { deleted: true, id };
  }
}
