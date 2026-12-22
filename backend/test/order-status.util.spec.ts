import {
  canCustomerCancel,
  canTransitionOrderStatus,
} from "../src/common/order-status.util";

describe("Order status state machine", () => {
  it("allows the happy path Placed -> Confirmed -> Packed -> Out for delivery -> Delivered", () => {
    expect(canTransitionOrderStatus("PLACED", "CONFIRMED")).toBe(true);
    expect(canTransitionOrderStatus("CONFIRMED", "PACKED")).toBe(true);
    expect(canTransitionOrderStatus("PACKED", "OUT_FOR_DELIVERY")).toBe(true);
    expect(canTransitionOrderStatus("OUT_FOR_DELIVERY", "DELIVERED")).toBe(true);
  });

  it("allows Delivery failed after dispatch and rescheduling back to Packed", () => {
    expect(canTransitionOrderStatus("OUT_FOR_DELIVERY", "DELIVERY_FAILED")).toBe(true);
    expect(canTransitionOrderStatus("DELIVERY_FAILED", "PACKED")).toBe(true);
    expect(canTransitionOrderStatus("DELIVERY_FAILED", "CANCELLED")).toBe(true);
  });

  it("blocks invalid jumps and terminal transitions", () => {
    expect(canTransitionOrderStatus("PLACED", "DELIVERED")).toBe(false);
    expect(canTransitionOrderStatus("DELIVERED", "CANCELLED")).toBe(false);
    expect(canTransitionOrderStatus("CANCELLED", "CONFIRMED")).toBe(false);
  });

  it("allows customer cancellation ONLY before packing", () => {
    expect(canCustomerCancel("PLACED")).toBe(true);
    expect(canCustomerCancel("CONFIRMED")).toBe(true);
    expect(canCustomerCancel("PACKED")).toBe(false);
    expect(canCustomerCancel("OUT_FOR_DELIVERY")).toBe(false);
    expect(canCustomerCancel("DELIVERED")).toBe(false);
  });
});
