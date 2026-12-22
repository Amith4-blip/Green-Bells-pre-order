-- ============================================================================
-- Green Bells - Farm-to-Home Delivery Platform
-- Migration: 001_initial_schema.sql
-- Engine:    PostgreSQL 16+
-- Currency:  Indian Rupees (INR), stored strictly in integer paise (1 INR = 100 paise)
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pg_trgm;    -- trigram search for catalogue

-- ============================================================================
-- 1. ENUMS
-- ============================================================================

CREATE TYPE user_role AS ENUM (
  'CUSTOMER',
  'DELIVERY_PARTNER',
  'ADMIN'
);

CREATE TYPE order_status AS ENUM (
  'PLACED',
  'CONFIRMED',
  'PACKED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
  'DELIVERY_FAILED'
);

CREATE TYPE payment_method AS ENUM (
  'COD',
  'ONLINE'
);

CREATE TYPE payment_status AS ENUM (
  'PENDING',
  'PAID',
  'FAILED',
  'REFUNDED',
  'PARTIALLY_REFUNDED'
);

CREATE TYPE payment_gateway AS ENUM (
  'COD',
  'RAZORPAY'
);

CREATE TYPE webhook_processing_status AS ENUM (
  'RECEIVED',
  'PROCESSED',
  'IGNORED',
  'FAILED'
);

CREATE TYPE stock_movement_reason AS ENUM (
  'INITIAL_STOCK',
  'ORDER_CONFIRM',
  'ORDER_CANCEL_RESTORE',
  'ADMIN_ADJUSTMENT'
);

CREATE TYPE notification_channel AS ENUM (
  'FCM_PUSH',
  'SMS'
);

CREATE TYPE notification_status AS ENUM (
  'QUEUED',
  'SENT',
  'FAILED'
);

CREATE TYPE issue_type AS ENUM (
  'DAMAGED',
  'STALE',
  'MISSING',
  'OTHER'
);

CREATE TYPE issue_status AS ENUM (
  'OPEN',
  'APPROVED_REFUND',
  'APPROVED_REPLACEMENT',
  'REJECTED',
  'RESOLVED'
);

-- ============================================================================
-- 2. UTILITY FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE SEQUENCE IF NOT EXISTS order_number_seq START 1001;

CREATE OR REPLACE FUNCTION generate_order_number()
RETURNS TEXT AS $$
BEGIN
  RETURN 'GB-' || TO_CHAR(NOW() AT TIME ZONE 'Asia/Kolkata', 'YYYYMMDD') || '-' ||
         LPAD(nextval('order_number_seq')::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 3. ACCOUNTS, 2FA, DEVICE TOKENS & ADDRESSES
-- ============================================================================

CREATE TABLE users (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role              user_role NOT NULL,
  name              VARCHAR(120) NOT NULL,
  phone             VARCHAR(15),               -- E.164 format e.g. +919876543210
  email             VARCHAR(180),              -- required for ADMIN login
  password_hash     TEXT,                      -- Argon2/bcrypt hash for ADMIN only
  mfa_enabled       BOOLEAN NOT NULL DEFAULT FALSE,
  mfa_secret_enc    TEXT,                      -- encrypted TOTP secret for ADMIN 2FA
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at     TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_users_phone_format CHECK (
    phone IS NULL OR phone ~ '^\+[1-9][0-9]{7,14}$'
  ),
  CONSTRAINT chk_users_auth_by_role CHECK (
    (role = 'ADMIN' AND email IS NOT NULL AND password_hash IS NOT NULL)
    OR
    (role IN ('CUSTOMER', 'DELIVERY_PARTNER') AND phone IS NOT NULL)
  )
);

CREATE UNIQUE INDEX uq_users_phone ON users (phone) WHERE phone IS NOT NULL;
CREATE UNIQUE INDEX uq_users_email_lower ON users (LOWER(email)) WHERE email IS NOT NULL;
CREATE INDEX idx_users_role_active ON users (role, is_active);

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE device_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform    VARCHAR(20) NOT NULL CHECK (platform IN ('ANDROID', 'IOS', 'WEB')),
  fcm_token   TEXT NOT NULL UNIQUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_device_tokens_user_id ON device_tokens (user_id);

CREATE TRIGGER trg_device_tokens_updated_at
  BEFORE UPDATE ON device_tokens
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE addresses (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label           VARCHAR(40) NOT NULL DEFAULT 'Home',
  recipient_name  VARCHAR(120) NOT NULL,
  recipient_phone VARCHAR(15) NOT NULL CHECK (recipient_phone ~ '^\+[1-9][0-9]{7,14}$'),
  line1           VARCHAR(200) NOT NULL,
  line2           VARCHAR(200),
  landmark        VARCHAR(150),
  city            VARCHAR(80) NOT NULL,
  state           VARCHAR(80) NOT NULL,
  pincode         CHAR(6) NOT NULL CHECK (pincode ~ '^[1-9][0-9]{5}$'),
  is_default      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ
);

CREATE INDEX idx_addresses_user_active ON addresses (user_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX uq_addresses_single_default
  ON addresses (user_id)
  WHERE is_default = TRUE AND deleted_at IS NULL;

CREATE TRIGGER trg_addresses_updated_at
  BEFORE UPDATE ON addresses
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 4. FARMERS, CATEGORIES, PRODUCTS & IMAGES (S3)
-- ============================================================================

-- Farmers have NO login in v1; Admin manages these profiles.
CREATE TABLE farmers (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(120) NOT NULL,
  farm_name   VARCHAR(160) NOT NULL,
  village     VARCHAR(120) NOT NULL,
  district    VARCHAR(120),
  state       VARCHAR(80) NOT NULL DEFAULT 'Karnataka',
  phone       VARCHAR(15) NOT NULL CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),
  bio         TEXT,
  photo_url   TEXT,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_farmers_active ON farmers (is_active);
CREATE INDEX idx_farmers_village_trgm ON farmers USING gin (village gin_trgm_ops);

CREATE TRIGGER trg_farmers_updated_at
  BEFORE UPDATE ON farmers
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE categories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        VARCHAR(60) NOT NULL UNIQUE,
  name        VARCHAR(80) NOT NULL,
  image_url   TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_categories_active_sort ON categories (is_active, sort_order);

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Removing a product sets is_active = FALSE and deleted_at = NOW(), keeping it in old orders.
CREATE TABLE products (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id           UUID NOT NULL REFERENCES farmers(id) ON DELETE RESTRICT,
  category_id         UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  slug                VARCHAR(140) NOT NULL,
  name                VARCHAR(160) NOT NULL,
  description         TEXT,
  unit                VARCHAR(40) NOT NULL,           -- e.g. '500 g', '1 kg', '1 L'
  price_paise         BIGINT NOT NULL CHECK (price_paise > 0),
  offer_percent       NUMERIC(5,2) NOT NULL DEFAULT 0
                        CHECK (offer_percent >= 0 AND offer_percent <= 100),
  stock_qty           INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at          TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_products_slug_active ON products (slug) WHERE deleted_at IS NULL;
CREATE INDEX idx_products_catalog ON products (category_id, is_active) WHERE deleted_at IS NULL;
CREATE INDEX idx_products_farmer ON products (farmer_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_products_name_trgm ON products USING gin (name gin_trgm_ops);
CREATE INDEX idx_products_desc_trgm ON products USING gin (COALESCE(description, '') gin_trgm_ops);

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE product_images (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id  UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  s3_key      TEXT NOT NULL UNIQUE,
  url         TEXT NOT NULL,
  is_primary  BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_product_images_product ON product_images (product_id, sort_order);
CREATE UNIQUE INDEX uq_product_images_primary
  ON product_images (product_id)
  WHERE is_primary = TRUE;

-- ============================================================================
-- 5. CART & DELIVERY SLOTS
-- ============================================================================

CREATE TABLE cart_items (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id  UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity    INTEGER NOT NULL CHECK (quantity > 0 AND quantity <= 99),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_cart_user_product UNIQUE (user_id, product_id)
);

CREATE INDEX idx_cart_items_user ON cart_items (user_id);

CREATE TRIGGER trg_cart_items_updated_at
  BEFORE UPDATE ON cart_items
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE delivery_slots (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_date        DATE NOT NULL,
  label            VARCHAR(80) NOT NULL,   -- e.g. 'Morning (6 AM - 9 AM)'
  start_time       TIME NOT NULL,
  end_time         TIME NOT NULL,
  max_orders       INTEGER NOT NULL CHECK (max_orders > 0),
  reserved_orders  INTEGER NOT NULL DEFAULT 0 CHECK (reserved_orders >= 0),
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_slot_time_range CHECK (end_time > start_time),
  CONSTRAINT chk_slot_capacity CHECK (reserved_orders <= max_orders),
  CONSTRAINT uq_delivery_slot UNIQUE (slot_date, start_time, end_time)
);

CREATE INDEX idx_delivery_slots_date_active ON delivery_slots (slot_date, is_active);

CREATE TRIGGER trg_delivery_slots_updated_at
  BEFORE UPDATE ON delivery_slots
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 6. ORDERS, LOCKED ORDER ITEMS & STATUS HISTORY
-- ============================================================================

CREATE TABLE orders (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number              VARCHAR(32) NOT NULL UNIQUE DEFAULT generate_order_number(),
  customer_id               UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  address_id                UUID REFERENCES addresses(id) ON DELETE SET NULL,
  delivery_address_snapshot JSONB NOT NULL,
  delivery_slot_id          UUID NOT NULL REFERENCES delivery_slots(id) ON DELETE RESTRICT,
  slot_snapshot             JSONB NOT NULL,

  status                    order_status NOT NULL DEFAULT 'PLACED',
  payment_method            payment_method NOT NULL,
  payment_status            payment_status NOT NULL DEFAULT 'PENDING',

  -- Server-calculated monetary snapshot (all in paise)
  subtotal_paise            BIGINT NOT NULL CHECK (subtotal_paise >= 0),
  discount_paise            BIGINT NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  delivery_fee_paise        BIGINT NOT NULL DEFAULT 0 CHECK (delivery_fee_paise >= 0),
  total_paise               BIGINT NOT NULL CHECK (total_paise >= 0),

  -- Guards idempotent stock deduction on CONFIRMED and restoration on CANCELLED
  stock_deducted            BOOLEAN NOT NULL DEFAULT FALSE,

  -- Hashed customer delivery OTP (verified by delivery partner on arrival)
  delivery_otp_hash         TEXT,
  delivery_otp_expires_at   TIMESTAMPTZ,

  customer_notes            TEXT,
  cancellation_reason       TEXT,
  cancelled_by_user_id      UUID REFERENCES users(id) ON DELETE SET NULL,
  failure_reason            TEXT,

  placed_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at              TIMESTAMPTZ,
  packed_at                 TIMESTAMPTZ,
  out_for_delivery_at       TIMESTAMPTZ,
  delivered_at              TIMESTAMPTZ,
  cancelled_at              TIMESTAMPTZ,
  failed_at                 TIMESTAMPTZ,

  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_orders_total_math CHECK (
    discount_paise <= subtotal_paise
    AND total_paise = (subtotal_paise - discount_paise + delivery_fee_paise)
  )
);

CREATE INDEX idx_orders_customer_created ON orders (customer_id, created_at DESC);
CREATE INDEX idx_orders_pending_admin
  ON orders (created_at DESC)
  WHERE status IN ('PLACED', 'CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERY_FAILED');
CREATE INDEX idx_orders_delivered_admin
  ON orders (delivered_at DESC)
  WHERE status = 'DELIVERED';
CREATE INDEX idx_orders_payment_status ON orders (payment_method, payment_status);
CREATE INDEX idx_orders_slot ON orders (delivery_slot_id);

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Price, offer, product name, unit and farmer are locked here at order placement time.
CREATE TABLE order_items (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id                    UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id                  UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  farmer_id                   UUID NOT NULL REFERENCES farmers(id) ON DELETE RESTRICT,

  product_name_snapshot       VARCHAR(160) NOT NULL,
  product_unit_snapshot       VARCHAR(40) NOT NULL,
  product_image_url_snapshot  TEXT,
  farmer_name_snapshot        VARCHAR(120) NOT NULL,
  farmer_village_snapshot     VARCHAR(120) NOT NULL,

  unit_mrp_paise              BIGINT NOT NULL CHECK (unit_mrp_paise > 0),
  offer_percent_snapshot      NUMERIC(5,2) NOT NULL DEFAULT 0
                                CHECK (offer_percent_snapshot >= 0 AND offer_percent_snapshot <= 100),
  unit_price_paise            BIGINT NOT NULL CHECK (unit_price_paise >= 0 AND unit_price_paise <= unit_mrp_paise),
  quantity                    INTEGER NOT NULL CHECK (quantity > 0),
  line_total_paise            BIGINT NOT NULL CHECK (line_total_paise = unit_price_paise * quantity),

  created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_order_items_order ON order_items (order_id);
CREATE INDEX idx_order_items_product ON order_items (product_id);
CREATE INDEX idx_order_items_farmer ON order_items (farmer_id);

CREATE TABLE order_status_history (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id           UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  from_status        order_status,
  to_status          order_status NOT NULL,
  changed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  changed_by_role    VARCHAR(24) NOT NULL,  -- CUSTOMER | DELIVERY_PARTNER | ADMIN | SYSTEM
  note               TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_order_status_history_order ON order_status_history (order_id, created_at);

-- ============================================================================
-- 7. PAYMENTS & IDEMPOTENT GATEWAY WEBHOOKS
-- ============================================================================

CREATE TABLE payments (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id             UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  method               payment_method NOT NULL,
  gateway              payment_gateway NOT NULL,
  status               payment_status NOT NULL DEFAULT 'PENDING',
  amount_paise         BIGINT NOT NULL CHECK (amount_paise >= 0),
  gateway_order_id     VARCHAR(120),          -- Razorpay order_id (order_...)
  gateway_payment_id   VARCHAR(120),          -- Razorpay payment_id (pay_...)
  gateway_ref          VARCHAR(160),
  paid_at              TIMESTAMPTZ,
  refund_amount_paise  BIGINT NOT NULL DEFAULT 0 CHECK (refund_amount_paise >= 0),
  refund_ref           VARCHAR(160),
  refunded_at          TIMESTAMPTZ,
  metadata             JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_payments_refund_le_amount CHECK (refund_amount_paise <= amount_paise),
  CONSTRAINT chk_payments_paid_timestamp CHECK (
    status <> 'PAID' OR paid_at IS NOT NULL
  )
);

CREATE INDEX idx_payments_order ON payments (order_id);
CREATE INDEX idx_payments_status_created ON payments (status, created_at DESC);
CREATE UNIQUE INDEX uq_payments_gateway_order_id
  ON payments (gateway_order_id) WHERE gateway_order_id IS NOT NULL;
CREATE UNIQUE INDEX uq_payments_gateway_payment_id
  ON payments (gateway_payment_id) WHERE gateway_payment_id IS NOT NULL;

CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Stores every webhook event to guarantee idempotent processing (handle once even if retried).
CREATE TABLE payment_webhook_events (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gateway            payment_gateway NOT NULL,
  event_id           VARCHAR(160) NOT NULL,
  event_type         VARCHAR(100) NOT NULL,
  signature_verified BOOLEAN NOT NULL,
  payload            JSONB NOT NULL,
  processing_status  webhook_processing_status NOT NULL DEFAULT 'RECEIVED',
  error_message      TEXT,
  received_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at       TIMESTAMPTZ,

  CONSTRAINT uq_webhook_gateway_event UNIQUE (gateway, event_id)
);

CREATE INDEX idx_webhook_events_status ON payment_webhook_events (processing_status, received_at);

-- ============================================================================
-- 8. DELIVERIES & COD CASH HANDOVER
-- ============================================================================

-- Supports rescheduling after DELIVERY_FAILED while keeping exactly one current assignment.
CREATE TABLE deliveries (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id                  UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  attempt_number            INTEGER NOT NULL DEFAULT 1 CHECK (attempt_number > 0),
  is_current                BOOLEAN NOT NULL DEFAULT TRUE,

  partner_id                UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assigned_by_admin_id      UUID REFERENCES users(id) ON DELETE SET NULL,
  assigned_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  picked_up_at              TIMESTAMPTZ,
  out_for_delivery_at       TIMESTAMPTZ,
  delivered_at              TIMESTAMPTZ,
  failed_at                 TIMESTAMPTZ,
  failure_reason            TEXT,
  otp_verified_at           TIMESTAMPTZ,

  cash_collected_paise      BIGINT NOT NULL DEFAULT 0 CHECK (cash_collected_paise >= 0),
  cash_handed_in_at         TIMESTAMPTZ,
  cash_handed_in_to_admin_id UUID REFERENCES users(id) ON DELETE SET NULL,

  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_deliveries_order_attempt UNIQUE (order_id, attempt_number)
);

CREATE UNIQUE INDEX uq_deliveries_current_order
  ON deliveries (order_id) WHERE is_current = TRUE;
CREATE INDEX idx_deliveries_partner_current
  ON deliveries (partner_id, is_current, assigned_at DESC);
CREATE INDEX idx_deliveries_unsettled_cash
  ON deliveries (partner_id)
  WHERE cash_collected_paise > 0 AND cash_handed_in_at IS NULL;

CREATE TRIGGER trg_deliveries_updated_at
  BEFORE UPDATE ON deliveries
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================================
-- 9. STOCK LEDGER, ORDER ISSUES, NOTIFICATIONS & ADMIN AUDIT LOGS
-- ============================================================================

CREATE TABLE stock_movements (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id     UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  order_id       UUID REFERENCES orders(id) ON DELETE SET NULL,
  delta_qty      INTEGER NOT NULL CHECK (delta_qty <> 0),
  balance_after  INTEGER NOT NULL CHECK (balance_after >= 0),
  reason         stock_movement_reason NOT NULL,
  actor_user_id  UUID REFERENCES users(id) ON DELETE SET NULL,
  note           TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_stock_movements_product ON stock_movements (product_id, created_at DESC);
CREATE INDEX idx_stock_movements_order ON stock_movements (order_id) WHERE order_id IS NOT NULL;

CREATE TABLE order_issues (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id              UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  order_item_id         UUID REFERENCES order_items(id) ON DELETE SET NULL,
  customer_id           UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  issue_type            issue_type NOT NULL,
  description           TEXT NOT NULL,
  photo_url             TEXT,
  status                issue_status NOT NULL DEFAULT 'OPEN',
  admin_note            TEXT,
  resolved_by_admin_id  UUID REFERENCES users(id) ON DELETE SET NULL,
  resolved_at           TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_order_issues_status ON order_issues (status, created_at DESC);
CREATE INDEX idx_order_issues_order ON order_issues (order_id);

CREATE TRIGGER trg_order_issues_updated_at
  BEFORE UPDATE ON order_issues
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE notifications (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id      UUID REFERENCES orders(id) ON DELETE SET NULL,
  channel       notification_channel NOT NULL,
  event_type    VARCHAR(60) NOT NULL,
  title         VARCHAR(160) NOT NULL,
  body          TEXT NOT NULL,
  status        notification_status NOT NULL DEFAULT 'QUEUED',
  provider_ref  TEXT,
  error_message TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at       TIMESTAMPTZ
);

CREATE INDEX idx_notifications_user_created ON notifications (user_id, created_at DESC);

CREATE TABLE admin_audit_logs (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id  UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  action         VARCHAR(80) NOT NULL,
  entity_type    VARCHAR(60) NOT NULL,
  entity_id      UUID,
  before_state   JSONB,
  after_state    JSONB,
  ip_address     INET,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_admin_audit_entity ON admin_audit_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX idx_admin_audit_admin ON admin_audit_logs (admin_user_id, created_at DESC);

-- ============================================================================
-- 10. ADMIN REPORTING VIEWS ("Not yet delivered" and "Delivered")
-- ============================================================================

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

CREATE OR REPLACE VIEW v_admin_orders_not_delivered AS
SELECT *
FROM v_admin_orders_base
WHERE status IN ('PLACED', 'CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERY_FAILED')
ORDER BY placed_at DESC;

CREATE OR REPLACE VIEW v_admin_orders_delivered AS
SELECT *
FROM v_admin_orders_base
WHERE status = 'DELIVERED'
ORDER BY delivered_at DESC NULLS LAST;

COMMIT;
