import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Module,
  NotFoundException,
  Param,
  Put,
} from "@nestjs/common";
import { IsInt, IsUUID, Max, Min } from "class-validator";
import { DatabaseService } from "../database/database.service";
import { AuthUser, CurrentUser, Roles } from "../common/roles";
import { calculateOrderPricing } from "../common/pricing.util";
import { loadConfig } from "../config/env";

class PutCartItemDto {
  @IsUUID() productId: string;
  @IsInt() @Min(0) @Max(99) quantity: number; // 0 removes the item
}

@Controller("cart")
@Roles("CUSTOMER")
export class CartController {
  private readonly cfg = loadConfig();

  constructor(private readonly db: DatabaseService) {}

  private async buildCartResponse(userId: string) {
    const res = await this.db.query(
      `SELECT
         ci.product_id, ci.quantity,
         p.name, p.slug, p.unit, p.price_paise, p.offer_percent, p.stock_qty, p.is_active, p.deleted_at,
         f.name AS farmer_name, f.village AS farmer_village,
         (SELECT pi.url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS image_url
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       JOIN farmers f ON f.id = p.farmer_id
       WHERE ci.user_id = $1
       ORDER BY ci.created_at ASC`,
      [userId],
    );

    const rows = res.rows.filter((r) => r.is_active && !r.deleted_at);
    const pricing = calculateOrderPricing(
      rows.map((r) => ({
        unitMrpPaise: Number(r.price_paise),
        offerPercent: Number(r.offer_percent),
        quantity: Number(r.quantity),
      })),
      {
        freeDeliveryThresholdPaise: this.cfg.freeDeliveryThresholdPaise,
        deliveryFeePaise: this.cfg.deliveryFeePaise,
      },
    );

    return {
      items: rows.map((r, i) => ({
        productId: r.product_id,
        slug: r.slug,
        name: r.name,
        unit: r.unit,
        imageUrl: r.image_url,
        farmerName: r.farmer_name,
        farmerVillage: r.farmer_village,
        stockQty: Number(r.stock_qty),
        quantity: Number(r.quantity),
        unitMrpPaise: pricing.lines[i].unitMrpPaise,
        offerPercent: pricing.lines[i].offerPercent,
        unitPricePaise: pricing.lines[i].unitPricePaise,
        lineTotalPaise: pricing.lines[i].lineTotalPaise,
      })),
      subtotalPaise: pricing.subtotalPaise,
      discountPaise: pricing.discountPaise,
      deliveryFeePaise: pricing.deliveryFeePaise,
      totalPaise: pricing.totalPaise,
      freeDeliveryThresholdPaise: this.cfg.freeDeliveryThresholdPaise,
    };
  }

  @Get()
  getCart(@CurrentUser() user: AuthUser) {
    return this.buildCartResponse(user.id);
  }

  @Put()
  async putCart(@CurrentUser() user: AuthUser, @Body() dto: PutCartItemDto) {
    if (dto.quantity === 0) {
      await this.db.query(`DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2`, [
        user.id,
        dto.productId,
      ]);
      return this.buildCartResponse(user.id);
    }

    const prod = await this.db.query(
      `SELECT id, stock_qty, is_active, deleted_at FROM products WHERE id = $1`,
      [dto.productId],
    );
    const p = prod.rows[0];
    if (!p || !p.is_active || p.deleted_at) {
      throw new NotFoundException("Product is no longer available");
    }
    if (dto.quantity > Number(p.stock_qty)) {
      throw new BadRequestException(`Only ${p.stock_qty} unit(s) currently in stock`);
    }

    await this.db.query(
      `INSERT INTO cart_items (user_id, product_id, quantity)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, product_id)
       DO UPDATE SET quantity = EXCLUDED.quantity, updated_at = NOW()`,
      [user.id, dto.productId, dto.quantity],
    );
    return this.buildCartResponse(user.id);
  }

  @Delete(":productId")
  async removeItem(@CurrentUser() user: AuthUser, @Param("productId") productId: string) {
    await this.db.query(`DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2`, [
      user.id,
      productId,
    ]);
    return this.buildCartResponse(user.id);
  }

  @Delete()
  async clear(@CurrentUser() user: AuthUser) {
    await this.db.query(`DELETE FROM cart_items WHERE user_id = $1`, [user.id]);
    return this.buildCartResponse(user.id);
  }
}

@Module({ controllers: [CartController] })
export class CartModule {}
