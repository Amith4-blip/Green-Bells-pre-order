import {
  Body,
  Controller,
  Delete,
  Get,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
} from "@nestjs/common";
import { IsBoolean, IsOptional, IsString, Matches } from "class-validator";
import { DatabaseService } from "../database/database.service";
import { AuthUser, CurrentUser, Roles } from "../common/roles";

class CreateFarmerDto {
  @IsString() name: string;
  @IsString() farmName: string;
  @IsString() village: string;
  @IsOptional() @IsString() district?: string;
  @IsOptional() @IsString() state?: string;
  @Matches(/^\+[1-9][0-9]{7,14}$/) phone: string;
  @IsOptional() @IsString() bio?: string;
  @IsOptional() @IsString() photoUrl?: string;
}

class UpdateFarmerDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() farmName?: string;
  @IsOptional() @IsString() village?: string;
  @IsOptional() @IsString() district?: string;
  @IsOptional() @IsString() state?: string;
  @IsOptional() @Matches(/^\+[1-9][0-9]{7,14}$/) phone?: string;
  @IsOptional() @IsString() bio?: string;
  @IsOptional() @IsString() photoUrl?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

@Controller("admin/farmers")
@Roles("ADMIN")
export class FarmersController {
  constructor(private readonly db: DatabaseService) {}

  @Get()
  async list() {
    const res = await this.db.query(
      `SELECT f.*,
         (SELECT COUNT(*)::int FROM products p WHERE p.farmer_id = f.id AND p.deleted_at IS NULL) AS product_count
       FROM farmers f
       ORDER BY f.is_active DESC, f.name ASC`,
    );
    return res.rows;
  }

  @Post()
  async create(@CurrentUser() admin: AuthUser, @Body() dto: CreateFarmerDto) {
    return this.db.withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO farmers (name, farm_name, village, district, state, phone, bio, photo_url)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [
          dto.name,
          dto.farmName,
          dto.village,
          dto.district ?? null,
          dto.state ?? "Karnataka",
          dto.phone,
          dto.bio ?? null,
          dto.photoUrl ?? null,
        ],
      );
      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, entity_type, entity_id, after_state)
         VALUES ($1, 'FARMER_CREATE', 'farmer', $2, $3::jsonb)`,
        [admin.id, res.rows[0].id, JSON.stringify(res.rows[0])],
      );
      return res.rows[0];
    });
  }

  @Patch(":id")
  async update(
    @CurrentUser() admin: AuthUser,
    @Param("id") id: string,
    @Body() dto: UpdateFarmerDto,
  ) {
    return this.db.withTransaction(async (client) => {
      const existing = await client.query(`SELECT * FROM farmers WHERE id = $1`, [id]);
      const cur = existing.rows[0];
      if (!cur) throw new NotFoundException("Farmer not found");

      const updated = await client.query(
        `UPDATE farmers SET
           name = $1, farm_name = $2, village = $3, district = $4, state = $5,
           phone = $6, bio = $7, photo_url = $8, is_active = $9
         WHERE id = $10 RETURNING *`,
        [
          dto.name ?? cur.name,
          dto.farmName ?? cur.farm_name,
          dto.village ?? cur.village,
          dto.district ?? cur.district,
          dto.state ?? cur.state,
          dto.phone ?? cur.phone,
          dto.bio ?? cur.bio,
          dto.photoUrl ?? cur.photo_url,
          dto.isActive ?? cur.is_active,
          id,
        ],
      );
      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, entity_type, entity_id, before_state, after_state)
         VALUES ($1, 'FARMER_UPDATE', 'farmer', $2, $3::jsonb, $4::jsonb)`,
        [admin.id, id, JSON.stringify(cur), JSON.stringify(updated.rows[0])],
      );
      return updated.rows[0];
    });
  }

  @Delete(":id")
  async deactivate(@CurrentUser() admin: AuthUser, @Param("id") id: string) {
    return this.db.withTransaction(async (client) => {
      const res = await client.query(
        `UPDATE farmers SET is_active = FALSE WHERE id = $1 RETURNING *`,
        [id],
      );
      if (!res.rows[0]) throw new NotFoundException("Farmer not found");
      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, entity_type, entity_id, after_state)
         VALUES ($1, 'FARMER_DEACTIVATE', 'farmer', $2, $3::jsonb)`,
        [admin.id, id, JSON.stringify(res.rows[0])],
      );
      return { deactivated: true, id };
    });
  }
}

@Module({ controllers: [FarmersController] })
export class FarmersModule {}
