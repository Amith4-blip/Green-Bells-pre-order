import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { OrdersPage } from "../pages/orders/OrdersPage";

const mockPendingOrder = {
  id: "o-1",
  order_number: "GB-20261222-001001",
  status: "CONFIRMED",
  payment_method: "COD",
  payment_status: "PENDING",
  is_paid: false,
  total_paise: 12000,
  subtotal_paise: 13000,
  discount_paise: 1000,
  delivery_fee_paise: 0,
  placed_at: "2026-12-22T06:00:00Z",
  confirmed_at: "2026-12-22T06:00:00Z",
  packed_at: null,
  out_for_delivery_at: null,
  delivered_at: null,
  slot_snapshot: { slotDate: "2026-12-22", label: "Morning (6 AM - 9 AM)" },
  delivery_address_snapshot: { line1: "Flat T4-902", city: "Bengaluru", pincode: "560092" },
  customer_id: "c-1",
  customer_name: "Ananya Sharma",
  customer_phone: "+919876543210",
  partner_id: null,
  partner_name: null,
  partner_phone: null,
  delivery_id: null,
  cash_collected_paise: 0,
  cash_handed_in_at: null,
  items: [
    {
      product_id: "p-1",
      name: "Dawn Spinach",
      unit: "500 g",
      quantity: 2,
      unit_mrp_paise: 4500,
      offer_percent: 10,
      unit_price_paise: 4050,
      line_total_paise: 8100,
      farmer_name: "Ramesh Gowda",
    },
  ],
};

const mockDeliveredOrder = {
  ...mockPendingOrder,
  id: "o-2",
  order_number: "GB-20261222-001002",
  status: "DELIVERED",
  payment_method: "ONLINE",
  payment_status: "PAID",
  is_paid: true,
  partner_id: "dp-1",
  partner_name: "Kiran Kumar",
  partner_phone: "+919876500001",
  delivered_at: "2026-12-22T08:30:00Z",
};

describe("Admin OrdersPage", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("status=not_delivered")) {
          return { ok: true, json: async () => [mockPendingOrder] };
        }
        if (url.includes("status=delivered")) {
          return { ok: true, json: async () => [mockDeliveredOrder] };
        }
        if (url.includes("/admin/partners")) {
          return {
            ok: true,
            json: async () => [
              { id: "dp-1", name: "Kiran Kumar", phone: "+919876500001", is_active: true, unsettled_cash_paise: 0, active_deliveries: 1 },
            ],
          };
        }
        return { ok: true, json: async () => [] };
      }),
    );
  });

  it("shows Not yet delivered and Delivered lists with full order details", async () => {
    render(<OrdersPage />);

    await waitFor(() => {
      expect(screen.getByText("GB-20261222-001001")).toBeInTheDocument();
    });
    expect(screen.getByText(/Dawn Spinach/)).toBeInTheDocument();
    expect(screen.getByText("NOT PAID")).toBeInTheDocument();
    expect(screen.getByText("Ananya Sharma")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Delivered\s*1$/i }));

    await waitFor(() => {
      expect(screen.getByText("GB-20261222-001002")).toBeInTheDocument();
    });
    expect(screen.getByText("PAID")).toBeInTheDocument();
    expect(screen.getByText("Kiran Kumar")).toBeInTheDocument();
  });
});
