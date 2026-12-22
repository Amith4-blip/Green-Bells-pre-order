-- ============================================================================
-- Green Bells - Development Seed Data (idempotent)
-- Password for dev admin account is a placeholder hash; replace via backend CLI in Step 2.
-- ============================================================================

BEGIN;

-- Categories (Vegetables, Fruits, Dairy, Grains)
INSERT INTO categories (slug, name, sort_order)
VALUES
  ('vegetables', 'Vegetables', 1),
  ('fruits',     'Fruits',     2),
  ('dairy',      'Dairy',      3),
  ('grains',     'Grains',     4)
ON CONFLICT (slug) DO NOTHING;

-- Sample Users (1 Admin, 1 Customer, 1 Delivery Partner)
INSERT INTO users (role, name, email, password_hash, mfa_enabled)
VALUES (
  'ADMIN',
  'Green Bells Admin',
  'admin@greenbells.in',
  '$argon2id$v=19$m=65536,t=3,p=4$PLACEHOLDER_REPLACE_IN_STEP_2$PLACEHOLDER',
  FALSE
)
ON CONFLICT DO NOTHING;

INSERT INTO users (role, name, phone)
VALUES
  ('CUSTOMER',         'Ananya Sharma', '+919876543210'),
  ('DELIVERY_PARTNER', 'Kiran Kumar',   '+919876500001')
ON CONFLICT DO NOTHING;

-- Saved customer address
INSERT INTO addresses (user_id, label, recipient_name, recipient_phone, line1, line2, city, state, pincode, is_default)
SELECT
  u.id,
  'Home',
  'Ananya Sharma',
  '+919876543210',
  'Flat T4-902, Sahakar Nagar',
  'Near Bellary Road',
  'Bengaluru',
  'Karnataka',
  '560092',
  TRUE
FROM users u
WHERE u.phone = '+919876543210'
  AND NOT EXISTS (SELECT 1 FROM addresses a WHERE a.user_id = u.id);

-- Farmers (managed by Admin; no login in v1)
INSERT INTO farmers (id, name, farm_name, village, district, state, phone, bio)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'Ramesh Gowda',
    'Nelamangala Bio-Cluster',
    'Nelamangala',
    'Bengaluru Rural',
    'Karnataka',
    '+919845011101',
    'Zero-chemical leafy greens, heirloom vegetables, and native grains.'
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'Lakshmi Narayana',
    'Doddaballapura Collective',
    'Doddaballapura',
    'Bengaluru Rural',
    'Karnataka',
    '+919845011102',
    'Tree-ripened fruits, A2 Gir dairy, and naturally sun-dried millets.'
  )
ON CONFLICT (id) DO NOTHING;

-- Products (prices stored in paise: e.g. 6800 = ₹68.00)
INSERT INTO products (farmer_id, category_id, slug, name, description, unit, price_paise, offer_percent, stock_qty)
SELECT
  '11111111-1111-4111-8111-111111111101',
  c.id,
  p.slug, p.name, p.description, p.unit, p.price_paise, p.offer_percent, p.stock_qty
FROM categories c
JOIN (VALUES
  ('vegetables', 'dawn-spinach-bundle',   'Dawn Spinach (Palak)',      'Harvested at 5:30 AM, zero pesticide residue.',      '500 g',  4500, 10.00, 80),
  ('vegetables', 'heirloom-desi-tomato',  'Heirloom Desi Tomatoes',    'Vine-ripened open-pollinated nattu tomatoes.',       '1 kg',   6400,  0.00, 100),
  ('vegetables', 'tender-bhindi',         'Tender Baby Okra (Bhindi)', 'Crisp morning-picked okra without chemical spray.',  '500 g',  4800,  5.00, 65)
) AS p(cat_slug, slug, name, description, unit, price_paise, offer_percent, stock_qty)
  ON p.cat_slug = c.slug
ON CONFLICT DO NOTHING;

INSERT INTO products (farmer_id, category_id, slug, name, description, unit, price_paise, offer_percent, stock_qty)
SELECT
  '11111111-1111-4111-8111-111111111102',
  c.id,
  p.slug, p.name, p.description, p.unit, p.price_paise, p.offer_percent, p.stock_qty
FROM categories c
JOIN (VALUES
  ('fruits', 'bhagwa-pomegranate', 'Ruby Bhagwa Pomegranate', 'Naturally tree-ripened sweet pomegranates.',     '1 kg',   18000, 12.00, 50),
  ('dairy',  'a2-gir-cow-milk',    'Pure A2 Gir Cow Milk',    'Morning milking chilled in glass bottles.',      '1 L',     9500,  0.00, 90),
  ('dairy',  'a2-malai-paneer',    'Fresh A2 Malai Paneer',   'Daily lemon-curdled paneer, no preservatives.',  '250 g',  14500,  5.00, 40),
  ('grains', 'hand-pounded-ragi',  'Native Finger Millet',    'Unpolished stone-cleaned red ragi grains.',      '1 kg',    9200,  8.00, 75),
  ('grains', 'sona-masoori-rice',  'Aged Sona Masoori Rice',  '12-month aged single-origin farm rice.',         '5 kg',   42000, 10.00, 30)
) AS p(cat_slug, slug, name, description, unit, price_paise, offer_percent, stock_qty)
  ON p.cat_slug = c.slug
ON CONFLICT DO NOTHING;

-- Delivery slots for today and tomorrow
INSERT INTO delivery_slots (slot_date, label, start_time, end_time, max_orders)
VALUES
  (CURRENT_DATE,     'Morning (6 AM - 9 AM)',   '06:00', '09:00', 50),
  (CURRENT_DATE,     'Evening (5 PM - 8 PM)',   '17:00', '20:00', 50),
  (CURRENT_DATE + 1, 'Morning (6 AM - 9 AM)',   '06:00', '09:00', 60),
  (CURRENT_DATE + 1, 'Evening (5 PM - 8 PM)',   '17:00', '20:00', 60)
ON CONFLICT (slot_date, start_time, end_time) DO NOTHING;

COMMIT;
