import { describe, expect, it } from "vitest";
import {
  DELIVERY_FEE_INR,
  FREE_DELIVERY_THRESHOLD_INR,
  calculateOrderPricing,
  generateOrderNumber,
} from "@/lib/pricing";
import { validateCheckoutPayload, validateProductPayload } from "@/lib/validation";

describe("Order pricing & invoice math", () => {
  it("charges ₹39 delivery fee when subtotal is under ₹499", () => {
    const res = calculateOrderPricing([
      { unitPriceInr: 68, quantity: 2, taxRatePct: 0 }, // 136
      { unitPriceInr: 95, quantity: 1, taxRatePct: 0 }, // 95
    ]);
    expect(res.subtotalInr).toBe(231);
    expect(res.deliveryFeeInr).toBe(DELIVERY_FEE_INR);
    expect(res.taxInr).toBe(0);
    expect(res.totalInr).toBe(231 + DELIVERY_FEE_INR);
    expect(res.freeDeliveryShortfallInr).toBe(FREE_DELIVERY_THRESHOLD_INR - 231);
  });

  it("waives delivery fee at ₹499+ and calculates 5% GST only on taxable pantry items", () => {
    const res = calculateOrderPricing([
      { unitPriceInr: 599, quantity: 1, taxRatePct: 0 }, // 0% GST
      { unitPriceInr: 395, quantity: 1, taxRatePct: 5 }, // 19.75 -> 20 GST
    ]);
    expect(res.subtotalInr).toBe(994);
    expect(res.deliveryFeeInr).toBe(0);
    expect(res.taxInr).toBe(20);
    expect(res.totalInr).toBe(1014);
    expect(res.freeDeliveryShortfallInr).toBe(0);
  });

  it("generates formatted unique order numbers", () => {
    const o1 = generateOrderNumber(new Date("2026-12-21T10:00:00Z"));
    expect(o1).toMatch(/^GB-20261221-\d{4}$/);
  });
});

describe("Input validation", () => {
  it("rejects invalid pincode or empty cart during checkout", () => {
    const badPin = validateCheckoutPayload({
      customerName: "Ananya",
      customerEmail: "ananya@example.com",
      customerPhone: "+91 98450 11223",
      deliveryAddress: "Flat T4-902, Sahakar Nagar",
      deliveryCity: "Bengaluru",
      deliveryPincode: "5600",
      items: [{ productId: "p1", quantity: 1 }],
    });
    expect(badPin.ok).toBe(false);

    const emptyCart = validateCheckoutPayload({
      customerName: "Ananya",
      customerEmail: "ananya@example.com",
      customerPhone: "+91 98450 11223",
      deliveryAddress: "Flat T4-902, Sahakar Nagar",
      deliveryCity: "Bengaluru",
      deliveryPincode: "560092",
      items: [],
    });
    expect(emptyCart.ok).toBe(false);
  });

  it("validates farmer product inputs cleanly", () => {
    const badPhoto = validateProductPayload({
      name: "Baby Palak",
      description: "Fresh dawn harvested baby spinach bunches.",
      photoUrl: "javascript:alert(1)",
      priceInr: 50,
      unit: "500 g",
      stockQty: 10,
      categoryId: "cat1",
    });
    expect(badPhoto.ok).toBe(false);

    const valid = validateProductPayload({
      name: "Baby Palak",
      description: "Fresh dawn harvested baby spinach bunches.",
      photoUrl: "/images/products/leafy-greens.svg",
      priceInr: 50,
      unit: "500 g",
      stockQty: 10,
      categoryId: "cat1",
    });
    expect(valid.ok).toBe(true);
  });
});
