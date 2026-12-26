/**
 * Green Bells — End-to-End Integration Tests (against live PostgreSQL + Redis).
 *
 * Run with:
 *   $env:RUN_INTEGRATION_TESTS="1"
 *   $env:DATABASE_URL="postgresql://gb_app:gb_dev_password_change_me@localhost:5432/green_bells"
 *   $env:REDIS_URL="redis://localhost:6379"
 *   $env:JWT_SECRET="integration-test-jwt-secret-1234567890"
 *   $env:OTP_HMAC_SECRET="integration-test-otp-secret"
 *   $env:RAZORPAY_WEBHOOK_SECRET="whsec_integration_test"
 *   npm test -- test/integration-e2e.spec.ts
 */
import { BadRequestException, UnauthorizedException } from "@nestjs/common";
import { DatabaseService } from "../src/database/database.service";
import { OrdersService } from "../src/orders/orders.service";
import { PaymentsService } from "../src/payments/payments.service";
import { DeliveryService } from "../src/delivery/delivery.service";
import { AdminOrdersService } from "../src/admin/orders/admin-orders.service";
import { AdminOrdersController } from "../src/admin/orders/admin-orders.controller";
import { hmacSha256Hex } from "../src/common/crypto.util";

const RUN = process.env.RUN_INTEGRATION_TESTS === "1";
const describeIfLive = RUN ? describe : describe.skip;

describeIfLive("Green Bells Live DB E2E Integration Suite", () => {
  let db: DatabaseService;
  let ordersSvc: OrdersService;
  let paymentsSvc: PaymentsService;
  let deliverySvc: DeliveryService;
  let adminOrdersCtrl: AdminOrdersController;

  let customer: any;
  let partner: any;
  let admin: any;
  let addressId: string;
  let slotId: string;
  let productId: string;
  let initialStock: number;

  const mockNotify = { notifyUserOrderEvent: jest.fn(async () => {}) } as any;

  beforeAll(async () => {
    db = new DatabaseService();
    ordersSvc = new OrdersService(db, mockNotify);
    paymentsSvc = new PaymentsService(db, ordersSvc, mockNotify);
    deliverySvc = new DeliveryService(db, mockNotify);
    adminOrdersCtrl = new AdminOrdersController(new AdminOrdersService(db, ordersSvc));

    customer = (await db.query(`SELECT id, role, name, phone, email FROM users WHERE role = 'CUSTOMER' LIMIT 1`)).rows[0];
    partner = (await db.query(`SELECT id, role, name, phone, email FROM users WHERE role = 'DELIVERY_PARTNER' LIMIT 1`)).rows[0];
    admin = (await db.query(`SELECT id, role, name, phone, email FROM users WHERE role = 'ADMIN' LIMIT 1`)).rows[0];
    addressId = (await db.query(`SELECT id FROM addresses WHERE user_id = $1 AND deleted_at IS NULL LIMIT 1`, [customer.id])).rows[0].id;
    slotId = (await db.query(`SELECT id FROM delivery_slots WHERE is_active = TRUE AND reserved_orders < max_orders LIMIT 1`)).rows[0].id;

    const prod = (await db.query(`SELECT id, stock_qty FROM products WHERE is_active = TRUE AND deleted_at IS NULL LIMIT 1`)).rows[0];
    productId = prod.id;
    initialStock = Number(prod.stock_qty);
  });

  afterAll(async () => {
    await db.onModuleDestroy();
  });

  it("completes full COD flow: deduct stock -> pending list -> pack -> assign -> OTP/COD -> delivered list", async () => {
    // 1. Add 2 items to cart
    await db.query(
      `INSERT INTO cart_items (user_id, product_id, quantity) VALUES ($1, $2, 2)
       ON CONFLICT (user_id, product_id) DO UPDATE SET quantity = 2`,
      [customer.id, productId],
    );

    // 2. Place COD order
    const placed = await ordersSvc.placeOrder(customer, {
      addressId,
      deliverySlotId: slotId,
      paymentMethod: "COD",
    });
    const orderId = placed.order.id;
    const otp = placed.devDeliveryOtp!;
    const expectedTotal = Number(placed.order.total_paise);
    const lockedPrice = Number(
      (await db.query(`SELECT unit_price_paise FROM order_items WHERE order_id = $1`, [orderId])).rows[0].unit_price_paise,
    );

    // Stock deducted by 2 immediately on COD confirmation
    const stockAfterOrder = Number((await db.query(`SELECT stock_qty FROM products WHERE id = $1`, [productId])).rows[0].stock_qty);
    expect(stockAfterOrder).toBe(initialStock - 2);

    // Price lock test: change product price afterwards; old order item stays unchanged
    await db.query(`UPDATE products SET price_paise = price_paise + 5000 WHERE id = $1`, [productId]);
    const stillLockedPrice = Number(
      (await db.query(`SELECT unit_price_paise FROM order_items WHERE order_id = $1`, [orderId])).rows[0].unit_price_paise,
    );
    expect(stillLockedPrice).toBe(lockedPrice);

    // Appears in Admin "Not yet delivered"
    const pendingList = await adminOrdersCtrl.listOrders("not_delivered");
    expect(pendingList.some((o: any) => o.id === orderId)).toBe(true);

    // Admin packs and assigns partner
    await adminOrdersCtrl.updateStatus(admin, orderId, { status: "PACKED" });
    await adminOrdersCtrl.assignPartner(admin, orderId, { partnerId: partner.id });

    // Customer CANNOT cancel after packing
    await expect(ordersSvc.cancelOrder(customer, orderId, {})).rejects.toThrow(BadRequestException);

    // Partner picks up
    await deliverySvc.pickup(partner, orderId);

    // Wrong OTP rejected
    await expect(
      deliverySvc.completeDelivery(partner, orderId, { otp: "9999", cashCollectedPaise: expectedTotal }),
    ).rejects.toThrow(UnauthorizedException);

    // Mismatched COD cash rejected
    await expect(
      deliverySvc.completeDelivery(partner, orderId, { otp, cashCollectedPaise: expectedTotal - 100 }),
    ).rejects.toThrow(BadRequestException);

    // Valid OTP + exact COD cash completes and moves order to Delivered list as PAID
    await deliverySvc.completeDelivery(partner, orderId, { otp, cashCollectedPaise: expectedTotal });
    const deliveredList = await adminOrdersCtrl.listOrders("delivered");
    const row = deliveredList.find((o: any) => o.id === orderId);
    expect(row).toBeDefined();
    expect(row!.is_paid).toBe(true);

    // Restore product price for cleanliness
    await db.query(`UPDATE products SET price_paise = price_paise - 5000 WHERE id = $1`, [productId]);
  });

  it("verifies Razorpay webhook signature & enforces idempotent single stock deduction", async () => {
    const stockBefore = Number((await db.query(`SELECT stock_qty FROM products WHERE id = $1`, [productId])).rows[0].stock_qty);

    await db.query(
      `INSERT INTO cart_items (user_id, product_id, quantity) VALUES ($1, $2, 1)
       ON CONFLICT (user_id, product_id) DO UPDATE SET quantity = 1`,
      [customer.id, productId],
    );
    const placed = await ordersSvc.placeOrder(customer, {
      addressId,
      deliverySlotId: slotId,
      paymentMethod: "ONLINE",
    });
    const orderId = placed.order.id;
    const totalPaise = Number(placed.order.total_paise);

    // Admin CANNOT manually confirm unpaid ONLINE order
    await expect(adminOrdersCtrl.updateStatus(admin, orderId, { status: "CONFIRMED" })).rejects.toThrow(BadRequestException);

    // Attach fake gateway order ID for webhook lookup
    const gwOrderId = `order_test_${Date.now()}`;
    await db.query(`UPDATE payments SET gateway_order_id = $1 WHERE order_id = $2`, [gwOrderId, orderId]);

    const body = Buffer.from(
      JSON.stringify({
        event: "payment.captured",
        payload: { payment: { entity: { id: `pay_${Date.now()}`, order_id: gwOrderId, amount: totalPaise, method: "upi" } } },
      }),
    );
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET!;
    const validSig = hmacSha256Hex(body, secret);
    const eventId = `evt_e2e_${Date.now()}`;

    // Tampered signature rejected
    await expect(paymentsSvc.handleRazorpayWebhook(body, "bad_sig", eventId)).rejects.toThrow(UnauthorizedException);

    // First valid webhook confirms & deducts stock by 1
    const first = await paymentsSvc.handleRazorpayWebhook(body, validSig, eventId);
    expect((first as any).processed).toBe(true);
    const stockAfterFirst = Number((await db.query(`SELECT stock_qty FROM products WHERE id = $1`, [productId])).rows[0].stock_qty);
    expect(stockAfterFirst).toBe(stockBefore - 1);

    // Duplicate webhook replay returns duplicate:true and does NOT double-deduct stock
    const replay = await paymentsSvc.handleRazorpayWebhook(body, validSig, eventId);
    expect((replay as any).duplicate).toBe(true);
    const stockAfterReplay = Number((await db.query(`SELECT stock_qty FROM products WHERE id = $1`, [productId])).rows[0].stock_qty);
    expect(stockAfterReplay).toBe(stockBefore - 1);

    // Cancelling confirmed order restores stock once
    await ordersSvc.cancelOrder(customer, orderId, { reason: "E2E test cleanup" });
    const stockAfterCancel = Number((await db.query(`SELECT stock_qty FROM products WHERE id = $1`, [productId])).rows[0].stock_qty);
    expect(stockAfterCancel).toBe(stockBefore);
  });
});
