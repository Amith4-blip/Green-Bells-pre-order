import { describe, expect, it } from "vitest";
import { canCustomerOrTokenViewOrder } from "@/lib/auth";
import { validateStatusTransition } from "@/lib/validation";

describe("Role permissions & status transitions", () => {
  it("allows farmers only permitted fulfillment statuses", () => {
    expect(validateStatusTransition("FARMER", "CONFIRMED").ok).toBe(true);
    expect(validateStatusTransition("FARMER", "HARVESTED_PACKED").ok).toBe(true);
    expect(validateStatusTransition("FARMER", "OUT_FOR_DELIVERY").ok).toBe(true);

    expect(validateStatusTransition("FARMER", "DELIVERED").ok).toBe(false);
    expect(validateStatusTransition("FARMER", "CANCELLED").ok).toBe(false);
    expect(validateStatusTransition("CUSTOMER", "CONFIRMED").ok).toBe(false);
  });

  it("allows admins all valid order statuses", () => {
    expect(validateStatusTransition("ADMIN", "DELIVERED").ok).toBe(true);
    expect(validateStatusTransition("ADMIN", "CANCELLED").ok).toBe(true);
    expect(validateStatusTransition("ADMIN", "BOGUS_STATUS").ok).toBe(false);
  });

  it("protects customer addresses and order details from unauthorized viewers", () => {
    const base = {
      orderUserId: "user_1",
      orderReceiptToken: "secret-token-123",
      orderCustomerPhone: "+91 98450 11223",
    };

    // Unauthenticated without token or phone -> denied
    expect(
      canCustomerOrTokenViewOrder({ ...base, user: null })
    ).toBe(false);

    // Different logged-in customer -> denied
    expect(
      canCustomerOrTokenViewOrder({
        ...base,
        user: {
          id: "user_2",
          name: "Other",
          email: "other@example.com",
          phone: "9999999999",
          role: "CUSTOMER",
          defaultAddress: null,
          defaultCity: null,
          defaultPincode: null,
          farmProfile: null,
        },
      })
    ).toBe(false);

    // Matching receipt token -> allowed
    expect(
      canCustomerOrTokenViewOrder({
        ...base,
        user: null,
        providedToken: "secret-token-123",
      })
    ).toBe(true);

    // Matching phone -> allowed
    expect(
      canCustomerOrTokenViewOrder({
        ...base,
        user: null,
        providedPhone: "9845011223",
      })
    ).toBe(true);
  });
});
