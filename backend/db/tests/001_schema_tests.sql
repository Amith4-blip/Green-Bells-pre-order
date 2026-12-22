-- ============================================================================
-- Green Bells - Schema Constraint & Business Rule Verification Tests
-- Run with: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/db/tests/001_schema_tests.sql
-- Everything runs inside a transaction and rolls back cleanly at the end.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_customer_id UUID;
  v_partner_id  UUID;
  v_admin_id    UUID;
  v_address_id  UUID;
  v_slot_id     UUID;
  v_product_id  UUID;
  v_farmer_id   UUID;
  v_order_id    UUID;
  v_pending_cnt INTEGER;
  v_deliv_cnt   INTEGER;
BEGIN
  SELECT id INTO v_customer_id FROM users WHERE role = 'CUSTOMER' LIMIT 1;
  SELECT id INTO v_partner_id  FROM users WHERE role = 'DELIVERY_PARTNER' LIMIT 1;
  SELECT id INTO v_admin_id    FROM users WHERE role = 'ADMIN' LIMIT 1;
  SELECT id INTO v_address_id  FROM addresses WHERE user_id = v_customer_id LIMIT 1;
  SELECT id INTO v_slot_id     FROM delivery_slots LIMIT 1;
  SELECT id, farmer_id INTO v_product_id, v_farmer_id FROM products WHERE is_active = TRUE LIMIT 1;

  -- TEST 1: Role auth check prevents ADMIN without email/password
  BEGIN
    INSERT INTO users (role, name, phone) VALUES ('ADMIN', 'Bad Admin', '+919999999999');
    RAISE EXCEPTION 'FAIL Test 1: ADMIN without email/password should be rejected';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- TEST 2: Order total math check rejects mismatched totals
  BEGIN
    INSERT INTO orders (
      customer_id, address_id, delivery_address_snapshot, delivery_slot_id, slot_snapshot,
      payment_method, subtotal_paise, discount_paise, delivery_fee_paise, total_paise
    ) VALUES (
      v_customer_id, v_address_id, '{}'::jsonb, v_slot_id, '{}'::jsonb,
      'COD', 10000, 1000, 3000, 99999
    );
    RAISE EXCEPTION 'FAIL Test 2: mismatched total_paise should be rejected';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- TEST 3: Create valid order + locked order item + verify admin "Not yet delivered" view
  INSERT INTO orders (
    customer_id, address_id, delivery_address_snapshot, delivery_slot_id, slot_snapshot,
    status, payment_method, payment_status,
    subtotal_paise, discount_paise, delivery_fee_paise, total_paise
  ) VALUES (
    v_customer_id, v_address_id,
    '{"line1":"Flat T4-902","city":"Bengaluru","pincode":"560092"}'::jsonb,
    v_slot_id,
    '{"label":"Morning (6 AM - 9 AM)"}'::jsonb,
    'CONFIRMED', 'COD', 'PENDING',
    10000, 1000, 0, 9000
  ) RETURNING id INTO v_order_id;

  INSERT INTO order_items (
    order_id, product_id, farmer_id,
    product_name_snapshot, product_unit_snapshot,
    farmer_name_snapshot, farmer_village_snapshot,
    unit_mrp_paise, offer_percent_snapshot, unit_price_paise, quantity, line_total_paise
  ) VALUES (
    v_order_id, v_product_id, v_farmer_id,
    'Locked Name', '1 kg',
    'Locked Farmer', 'Nelamangala',
    5000, 10.00, 4500, 2, 9000
  );

  SELECT COUNT(*) INTO v_pending_cnt FROM v_admin_orders_not_delivered WHERE id = v_order_id;
  IF v_pending_cnt <> 1 THEN
    RAISE EXCEPTION 'FAIL Test 3: order must appear in v_admin_orders_not_delivered';
  END IF;

  -- TEST 4: Soft-hide product keeps order history; hard delete is blocked by FK RESTRICT
  UPDATE products SET is_active = FALSE, deleted_at = NOW() WHERE id = v_product_id;
  BEGIN
    DELETE FROM products WHERE id = v_product_id;
    RAISE EXCEPTION 'FAIL Test 4: hard delete of ordered product must be blocked';
  EXCEPTION WHEN foreign_key_violation THEN
    NULL;
  END;

  -- TEST 5: Webhook idempotency rejects duplicate (gateway, event_id)
  INSERT INTO payment_webhook_events (gateway, event_id, event_type, signature_verified, payload)
  VALUES ('RAZORPAY', 'evt_test_001', 'payment.captured', TRUE, '{}'::jsonb);

  BEGIN
    INSERT INTO payment_webhook_events (gateway, event_id, event_type, signature_verified, payload)
    VALUES ('RAZORPAY', 'evt_test_001', 'payment.captured', TRUE, '{}'::jsonb);
    RAISE EXCEPTION 'FAIL Test 5: duplicate webhook event_id must be rejected';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  -- TEST 6: Marking order PAID requires paid_at timestamp
  BEGIN
    INSERT INTO payments (order_id, method, gateway, status, amount_paise)
    VALUES (v_order_id, 'COD', 'COD', 'PAID', 9000);
    RAISE EXCEPTION 'FAIL Test 6: PAID payment without paid_at must be rejected';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- TEST 7: Only one current delivery assignment per order
  INSERT INTO deliveries (order_id, attempt_number, is_current, partner_id, assigned_by_admin_id)
  VALUES (v_order_id, 1, TRUE, v_partner_id, v_admin_id);

  BEGIN
    INSERT INTO deliveries (order_id, attempt_number, is_current, partner_id, assigned_by_admin_id)
    VALUES (v_order_id, 2, TRUE, v_partner_id, v_admin_id);
    RAISE EXCEPTION 'FAIL Test 7: two current deliveries on one order must be rejected';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  -- TEST 8: Completing delivery moves order automatically to v_admin_orders_delivered
  UPDATE orders SET status = 'DELIVERED', payment_status = 'PAID', delivered_at = NOW() WHERE id = v_order_id;
  SELECT COUNT(*) INTO v_pending_cnt FROM v_admin_orders_not_delivered WHERE id = v_order_id;
  SELECT COUNT(*) INTO v_deliv_cnt   FROM v_admin_orders_delivered     WHERE id = v_order_id;
  IF v_pending_cnt <> 0 OR v_deliv_cnt <> 1 THEN
    RAISE EXCEPTION 'FAIL Test 8: delivered order must move from pending view to delivered view';
  END IF;

  -- TEST 9: Stock cannot go negative
  BEGIN
    UPDATE products SET stock_qty = -1 WHERE id = v_product_id;
    RAISE EXCEPTION 'FAIL Test 9: negative stock_qty must be rejected';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  RAISE NOTICE 'ALL 9 DATABASE SCHEMA TESTS PASSED';
END $$;

ROLLBACK;
