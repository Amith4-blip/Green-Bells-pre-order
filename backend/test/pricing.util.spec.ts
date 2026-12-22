import {
  calculateDiscountedUnitPricePaise,
  calculateOrderPricing,
} from "../src/common/pricing.util";

describe("Server-side INR pricing calculations (integer paise)", () => {
  const opts = { freeDeliveryThresholdPaise: 49900, deliveryFeePaise: 3900 };

  it("applies percentage offers and rounds cleanly in paise", () => {
    expect(calculateDiscountedUnitPricePaise(4500, 10)).toBe(4050); // ₹45 - 10% = ₹40.50
    expect(calculateDiscountedUnitPricePaise(18000, 12)).toBe(15840); // ₹180 - 12% = ₹158.40
    expect(calculateDiscountedUnitPricePaise(9500, 0)).toBe(9500);
  });

  it("charges ₹39 delivery under ₹499 after discount", () => {
    const res = calculateOrderPricing(
      [{ unitMrpPaise: 10000, offerPercent: 10, quantity: 2 }],
      opts,
    );
    expect(res.subtotalPaise).toBe(20000);
    expect(res.discountPaise).toBe(2000);
    expect(res.deliveryFeePaise).toBe(3900);
    expect(res.totalPaise).toBe(21900);
  });

  it("grants free delivery at ₹499+ after discount", () => {
    const res = calculateOrderPricing(
      [{ unitMrpPaise: 50000, offerPercent: 0, quantity: 1 }],
      opts,
    );
    expect(res.deliveryFeePaise).toBe(0);
    expect(res.totalPaise).toBe(50000);
  });

  it("does not charge delivery on an empty cart", () => {
    const res = calculateOrderPricing([], opts);
    expect(res.totalPaise).toBe(0);
    expect(res.deliveryFeePaise).toBe(0);
  });
});
