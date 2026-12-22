import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, Min } from "class-validator";
import { DatabaseService } from "../database/database.service";
import { StorageService } from "../storage/storage.service";
import { AuthUser, CurrentUser, Public, Roles } from "../common/roles";
import { calculateDiscountedUnitPricePaise } from "../common/pricing.util";

class CreateProductDto {
  @IsUUID() farmerId: string;
  @IsUUID() categoryId: string;
  @IsString() name: string;
  @IsOptional() @IsString() slug?: string;
  @IsOptional() @IsString() description?: string;
  @IsString() unit: string;
  @IsInt() @Min(100) pricePaise: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) offerPercent?: number;
  @IsInt() @Min(0) stockQty: number;
  @IsOptional() @IsInt() @Min(0) lowStockThreshold?: number;
}

class UpdateProductDto {
  @IsOptional() @IsUUID() farmerId?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() slug?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() unit?: string;
  @IsOptional() @IsInt() @Min(100) pricePaise?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) offerPercent?: number;
  @IsOptional() @IsInt() @Min(0) stockQty?: number;
  @IsOptional() @IsInt() @Min(0) lowStockThreshold?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

class PresignImageDto {
  @IsString() contentType: string;
}

class AttachImageDto {
  @IsString() s3Key: string;
  @IsString() url: string;
  @IsOptional() @IsBoolean() isPrimary?: boolean;
  @IsOptional() @IsInt() @Min(0) sortOrder?: number;
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function formatProduct(row: any) {
  const pricePaise = Number(row.price_paise);
  const offerPercent = Number(row.offer_percent);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    unit: row.unit,
    pricePaise,
    offerPercent,
    effectivePricePaise: calculateDiscountedUnitPricePaise(pricePaise, offerPercent),
    stockQty: Number(row.stock_qty),
    lowStockThreshold: Number(row.low_stock_threshold),
    isActive: row.is_active,
    deletedAt: row.deleted_at,
    category: {
      id: row.category_id,
      slug: row.category_slug,
      name: row.category_name,
    },
    farmer: {
      id: row.farmer_id,
      name: row.farmer_name,
      farmName: row.farm_name,
      village: row.farmer_village,
      district: row.farmer_district,
      state: row.farmer_state,
      phone: row.farmer_phone,
      bio: row.farmer_bio,
      photoUrl: row.farmer_photo_url,
    },
    images: row.images ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const PRODUCT_SELECT_SQL = `
  SELECT
    p.*,
    c.slug AS category_slug,
    c.name AS category_name,
    f.name AS farmer_name,
    f.farm_name,
    f.village AS farmer_village,
    f.district AS farmer_district,
    f.state AS farmer_state,
    f.phone AS farmer_phone,
    f.bio AS farmer_bio,
    f.photo_url AS farmer_photo_url,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object('id', pi.id, 's3Key', pi.s3_key, 'url', pi.url, 'isPrimary', pi.is_primary, 'sortOrder', pi.sort_order)
          ORDER BY pi.is_primary DESC, pi.sort_order ASC, pi.created_at ASC
        )
        FROM product_images pi WHERE pi.product_id = p.id
      ),
      '[]'::jsonb
    ) AS images
  FROM products p
  JOIN categories c ON c.id = p.category_id
  JOIN farmers f ON f.id = p.farmer_id
`;

@Injectable()
export class CatalogueService {
  constructor(
    private readonly db: DatabaseService,
    private readonly storage: StorageService,
  ) {}

  async listCategories() {
    const res = await this.db.query(
      `SELECT id, slug, name, image_url, sort_order FROM categories WHERE is_active = TRUE ORDER BY sort_order ASC, name ASC`,
    );
    return res.rows;
  }

  async listDeliverySlots() {
    const res = await this.db.query(
      `SELECT id, slot_date, label, start_time, end_time, max_orders, reserved_orders,
              (max_orders - reserved_orders) AS available_orders
       FROM delivery_slots
       WHERE is_active = TRUE AND slot_date >= CURRENT_DATE AND reserved_orders < max_orders
       ORDER BY slot_date ASC, start_time ASC
       LIMIT 14`,
    );
    return res.rows;
  }

  async listPublicProducts(query: { category?: string; q?: string; page?: string; limit?: string }) {
    const page = Math.max(1, Number(query.page ?? 1) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit ?? 20) || 20));
    const offset = (page - 1) * limit;
    const params: unknown[] = [];
    const where: string[] = ["p.deleted_at IS NULL", "p.is_active = TRUE", "c.is_active = TRUE"];

    if (query.category && query.category !== "all") {
      params.push(query.category);
      where.push(`c.slug = $${params.length}`);
    }
    if (query.q?.trim()) {
      params.push(`%${query.q.trim()}%`);
      where.push(`(p.name ILIKE $${params.length} OR COALESCE(p.description, '') ILIKE $${params.length} OR f.name ILIKE $${params.length} OR f.village ILIKE $${params.length})`);
    }

    params.push(limit, offset);
    const sql = `
      ${PRODUCT_SELECT_SQL}
      WHERE ${where.join(" AND ")}
      ORDER BY p.stock_qty > 0 DESC, p.created_at DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}
    `;
    const res = await this.db.query(sql, params);
    return {
      page,
      limit,
      products: res.rows.map(formatProduct),
    };
  }

  async getPublicProduct(idOrSlug: string) {
    const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
    const res = await this.db.query(
      `${PRODUCT_SELECT_SQL}
       WHERE ${isUuid ? "p.id = $1" : "p.slug = $1"} AND p.deleted_at IS NULL AND p.is_active = TRUE`,
      [idOrSlug],
    );
    if (!res.rows[0]) throw new NotFoundException("Product not found");
    return formatProduct(res.rows[0]);
  }

  async listAdminProducts(includeRemoved: boolean) {
    const res = await this.db.query(
      `${PRODUCT_SELECT_SQL}
       ${includeRemoved ? "" : "WHERE p.deleted_at IS NULL"}
       ORDER BY p.deleted_at IS NULL DESC, p.updated_at DESC`,
    );
    return res.rows.map(formatProduct);
  }

  async createProduct(admin: AuthUser, dto: CreateProductDto) {
    const slug = slugify(dto.slug || dto.name);
    if (!slug) throw new BadRequestException("Invalid product name/slug");

    return this.db.withTransaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO products
           (farmer_id, category_id, slug, name, description, unit, price_paise, offer_percent, stock_qty, low_stock_threshold)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
        [
          dto.farmerId,
          dto.categoryId,
          slug,
          dto.name.trim(),
          dto.description?.trim() ?? null,
          dto.unit.trim(),
          dto.pricePaise,
          dto.offerPercent ?? 0,
          dto.stockQty,
          dto.lowStockThreshold ?? 5,
        ],
      );
      const product = inserted.rows[0];
      if (dto.stockQty > 0) {
        await client.query(
          `INSERT INTO stock_movements (product_id, delta_qty, balance_after, reason, actor_user_id, note)
           VALUES ($1, $2, $2, 'INITIAL_STOCK', $3, 'Created by admin')`,
          [product.id, dto.stockQty, admin.id],
        );
      }
      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, entity_type, entity_id, after_state)
         VALUES ($1, 'PRODUCT_CREATE', 'product', $2, $3::jsonb)`,
        [admin.id, product.id, JSON.stringify(product)],
      );
      const full = await client.query(`${PRODUCT_SELECT_SQL} WHERE p.id = $1`, [product.id]);
      return formatProduct(full.rows[0]);
    });
  }

  async updateProduct(admin: AuthUser, id: string, dto: UpdateProductDto) {
    return this.db.withTransaction(async (client) => {
      const curRes = await client.query(`SELECT * FROM products WHERE id = $1 FOR UPDATE`, [id]);
      const cur = curRes.rows[0];
      if (!cur) throw new NotFoundException("Product not found");

      const nextSlug = dto.slug ? slugify(dto.slug) : cur.slug;
      const nextStock = dto.stockQty ?? Number(cur.stock_qty);
      const updated = await client.query(
        `UPDATE products SET
           farmer_id = $1, category_id = $2, slug = $3, name = $4, description = $5,
           unit = $6, price_paise = $7, offer_percent = $8, stock_qty = $9,
           low_stock_threshold = $10, is_active = $11
         WHERE id = $12 RETURNING *`,
        [
          dto.farmerId ?? cur.farmer_id,
          dto.categoryId ?? cur.category_id,
          nextSlug,
          dto.name?.trim() ?? cur.name,
          dto.description !== undefined ? dto.description.trim() : cur.description,
          dto.unit?.trim() ?? cur.unit,
          dto.pricePaise ?? cur.price_paise,
          dto.offerPercent ?? cur.offer_percent,
          nextStock,
          dto.lowStockThreshold ?? cur.low_stock_threshold,
          dto.isActive ?? cur.is_active,
          id,
        ],
      );

      const delta = nextStock - Number(cur.stock_qty);
      if (delta !== 0) {
        await client.query(
          `INSERT INTO stock_movements (product_id, delta_qty, balance_after, reason, actor_user_id, note)
           VALUES ($1, $2, $3, 'ADMIN_ADJUSTMENT', $4, 'Manual stock update')`,
          [id, delta, nextStock, admin.id],
        );
      }

      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, entity_type, entity_id, before_state, after_state)
         VALUES ($1, 'PRODUCT_UPDATE', 'product', $2, $3::jsonb, $4::jsonb)`,
        [admin.id, id, JSON.stringify(cur), JSON.stringify(updated.rows[0])],
      );

      const full = await client.query(`${PRODUCT_SELECT_SQL} WHERE p.id = $1`, [id]);
      return formatProduct(full.rows[0]);
    });
  }

  // Soft-hide: keeps product in all old orders.
  async removeProduct(admin: AuthUser, id: string) {
    return this.db.withTransaction(async (client) => {
      const res = await client.query(
        `UPDATE products SET is_active = FALSE, deleted_at = NOW()
         WHERE id = $1 AND deleted_at IS NULL RETURNING *`,
        [id],
      );
      if (!res.rows[0]) throw new NotFoundException("Product not found or already removed");
      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, entity_type, entity_id, after_state)
         VALUES ($1, 'PRODUCT_SOFT_DELETE', 'product', $2, $3::jsonb)`,
        [admin.id, id, JSON.stringify(res.rows[0])],
      );
      return { removed: true, id, note: "Hidden from shop and preserved in past orders" };
    });
  }

  async presignImage(id: string, dto: PresignImageDto) {
    const check = await this.db.query(`SELECT id FROM products WHERE id = $1`, [id]);
    if (!check.rows[0]) throw new NotFoundException("Product not found");
    return this.storage.createProductImageUploadUrl(id, dto.contentType);
  }

  async attachImage(admin: AuthUser, id: string, dto: AttachImageDto) {
    return this.db.withTransaction(async (client) => {
      const check = await client.query(`SELECT id FROM products WHERE id = $1`, [id]);
      if (!check.rows[0]) throw new NotFoundException("Product not found");
      if (dto.isPrimary) {
        await client.query(`UPDATE product_images SET is_primary = FALSE WHERE product_id = $1`, [id]);
      }
      const res = await client.query(
        `INSERT INTO product_images (product_id, s3_key, url, is_primary, sort_order)
         VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [id, dto.s3Key, dto.url, Boolean(dto.isPrimary), dto.sortOrder ?? 0],
      );
      await client.query(
        `INSERT INTO admin_audit_logs (admin_user_id, action, entity_type, entity_id, after_state)
         VALUES ($1, 'PRODUCT_IMAGE_ADD', 'product', $2, $3::jsonb)`,
        [admin.id, id, JSON.stringify(res.rows[0])],
      );
      return res.rows[0];
    });
  }
}

@Controller()
export class CatalogueController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Public()
  @Get("categories")
  categories() {
    return this.catalogue.listCategories();
  }

  @Public()
  @Get("delivery-slots")
  slots() {
    return this.catalogue.listDeliverySlots();
  }

  @Public()
  @Get("products")
  products(@Query() query: { category?: string; q?: string; page?: string; limit?: string }) {
    return this.catalogue.listPublicProducts(query);
  }

  @Public()
  @Get("products/:idOrSlug")
  product(@Param("idOrSlug") idOrSlug: string) {
    return this.catalogue.getPublicProduct(idOrSlug);
  }

  @Roles("ADMIN")
  @Get("admin/products")
  adminList(@Query("includeRemoved") includeRemoved?: string) {
    return this.catalogue.listAdminProducts(includeRemoved === "true");
  }

  @Roles("ADMIN")
  @Post("admin/products")
  adminCreate(@CurrentUser() admin: AuthUser, @Body() dto: CreateProductDto) {
    return this.catalogue.createProduct(admin, dto);
  }

  @Roles("ADMIN")
  @Patch("admin/products/:id")
  adminUpdate(@CurrentUser() admin: AuthUser, @Param("id") id: string, @Body() dto: UpdateProductDto) {
    return this.catalogue.updateProduct(admin, id, dto);
  }

  @Roles("ADMIN")
  @Delete("admin/products/:id")
  adminDelete(@CurrentUser() admin: AuthUser, @Param("id") id: string) {
    return this.catalogue.removeProduct(admin, id);
  }

  @Roles("ADMIN")
  @Post("admin/products/:id/images/presign")
  presignImage(@Param("id") id: string, @Body() dto: PresignImageDto) {
    return this.catalogue.presignImage(id, dto);
  }

  @Roles("ADMIN")
  @Post("admin/products/:id/images")
  attachImage(@CurrentUser() admin: AuthUser, @Param("id") id: string, @Body() dto: AttachImageDto) {
    return this.catalogue.attachImage(admin, id, dto);
  }
}

@Module({ controllers: [CatalogueController], providers: [CatalogueService] })
export class CatalogueModule {}
