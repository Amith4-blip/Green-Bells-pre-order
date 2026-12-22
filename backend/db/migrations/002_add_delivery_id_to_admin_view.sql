-- Migration 002: expose current delivery_id in admin views for direct COD cash settlement
CREATE OR REPLACE VIEW v_admin_orders_base AS
SELECT
  o.id,
  o.order_number,
  o.status,
  o.payment_method,
  o.payment_status,
  (o.payment_status = 'PAID') AS is_paid,
  o.subtotal_paise,
  o.discount_paise,
  o.delivery_fee_paise,
  o.total_paise,
  o.placed_at,
  o.confirmed_at,
  o.packed_at,
  o.out_for_delivery_at,
  o.delivered_at,
  o.cancelled_at,
  o.failed_at,
  o.slot_snapshot,
  o.delivery_address_snapshot,
  cu.id AS customer_id,
  cu.name AS customer_name,
  cu.phone AS customer_phone,
  d.id AS delivery_id,
  dp.id AS partner_id,
  dp.name AS partner_name,
  dp.phone AS partner_phone,
  d.picked_up_at,
  d.cash_collected_paise,
  d.cash_handed_in_at,
  COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'product_id', oi.product_id,
          'name', oi.product_name_snapshot,
          'unit', oi.product_unit_snapshot,
          'quantity', oi.quantity,
          'unit_mrp_paise', oi.unit_mrp_paise,
          'offer_percent', oi.offer_percent_snapshot,
          'unit_price_paise', oi.unit_price_paise,
          'line_total_paise', oi.line_total_paise,
          'farmer_name', oi.farmer_name_snapshot
        ) ORDER BY oi.created_at
      )
      FROM order_items oi
      WHERE oi.order_id = o.id
    ),
    '[]'::jsonb
  ) AS items
FROM orders o
JOIN users cu ON cu.id = o.customer_id
LEFT JOIN deliveries d ON d.order_id = o.id AND d.is_current = TRUE
LEFT JOIN users dp ON dp.id = d.partner_id;
