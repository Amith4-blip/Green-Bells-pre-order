import { BadRequestException, UnauthorizedException } from "@nestjs/common";
import { hmacSha256Hex } from "../src/common/crypto.util";

// Minimal unit test verifying PaymentsService idempotency & DeliveryService OTP/COD logic
process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
process.env.JWT_SECRET = "test-jwt-secret-must-be-long-enough-1234";
process.env.OTP_HMAC_SECRET = "test-otp-secret";

import { DeliveryService } from "../src/delivery/delivery.service";
import { PaymentsService } from "../src/payments/payments.service";

describe("Delivery OTP & COD verification", () => {
  const partner = { id: "p-1", role: "DELIVERY_PARTNER" as const, name: "Kiran", phone: "+919876500001", email: null };
  const validOtp = "4821";
  const otpHash = hmacSha256Hex(validOtp, "test-otp-secret");

  function makeMockDb(order: any) {
    const client = {
      query: jest.fn(async (sql: string) => {
        if (sql.includes("FROM deliveries")) return { rows: [{ id: "d-1", partner_id: "p-1" }] };
        if (sql.includes("FROM orders")) return { rows: [order] };
        return { rows: [] };
      }),
    };
    return {
      client,
      db: { withTransaction: (fn: any) => fn(client), query: jest.fn() },
    };
  }

  it("rejects wrong customer OTP", async () => {
    const { db } = makeMockDb({ id: "o-1", status: "OUT_FOR_DELIVERY", delivery_otp_hash: otpHash, payment_method: "ONLINE", total_paise: 9000 });
    const svc = new DeliveryService(db as any, { notifyUserOrderEvent: jest.fn() } as any);
    await expect(svc.completeDelivery(partner, "o-1", { otp: "0000" })).rejects.toThrow(UnauthorizedException);
  });

  it("rejects COD completion when collected cash does not equal order total", async () => {
    const { db } = makeMockDb({ id: "o-1", status: "OUT_FOR_DELIVERY", delivery_otp_hash: otpHash, payment_method: "COD", total_paise: 9000 });
    const svc = new DeliveryService(db as any, { notifyUserOrderEvent: jest.fn() } as any);
    await expect(svc.completeDelivery(partner, "o-1", { otp: validOtp, cashCollectedPaise: 5000 })).rejects.toThrow(BadRequestException);
  });

  it("marks COD order DELIVERED and PAID when OTP and exact cash match", async () => {
    const { db, client } = makeMockDb({ id: "o-1", order_number: "GB-1", customer_id: "c-1", status: "OUT_FOR_DELIVERY", delivery_otp_hash: otpHash, payment_method: "COD", total_paise: 9000 });
    const notify = { notifyUserOrderEvent: jest.fn() };
    const svc = new DeliveryService(db as any, notify as any);
    const res = await svc.completeDelivery(partner, "o-1", { otp: validOtp, cashCollectedPaise: 9000 });
    expect(res).toEqual({ orderId: "o-1", status: "DELIVERED", cashCollectedPaise: 9000 });
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining("UPDATE payments SET status = 'PAID'"), ["o-1"]);
    expect(notify.notifyUserOrderEvent).toHaveBeenCalled();
  });
});

describe("PaymentsService webhook idempotency", () => {
  it("ignores duplicate Razorpay event IDs without double-deducting stock", async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = "whsec_unit";
    const body = Buffer.from(JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_1", order_id: "order_1", amount: 9000 } } } }));
    const sig = hmacSha256Hex(body, "whsec_unit");

    const client = {
      query: jest.fn(async (sql: string) => {
        if (sql.includes("INSERT INTO payment_webhook_events")) return { rows: [] }; // already exists
        return { rows: [] };
      }),
    };
    const db = { withTransaction: (fn: any) => fn(client) };
    const orders = { deductStockForOrderTx: jest.fn() };
    const svc = new PaymentsService(db as any, orders as any, { notifyUserOrderEvent: jest.fn() } as any);

    const res = await svc.handleRazorpayWebhook(body, sig, "evt_dup_1");
    expect(res).toEqual({ duplicate: true, eventId: "evt_dup_1" });
    expect(orders.deductStockForOrderTx).not.toHaveBeenCalled();
  });
});
