"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  FileText,
  Truck,
  AlertCircle,
  ArrowLeft,
  ShoppingBag,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { formatInr } from "@/lib/constants";

export default function CheckoutPage() {
  const { user, cart, clearCart, pricing } = useApp();

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("Bengaluru");
  const [deliveryPincode, setDeliveryPincode] = useState("560092");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"PAY_ON_DELIVERY" | "UPI_PREORDER" | "CARD_TEST">(
    "PAY_ON_DELIVERY"
  );
  const [saveAddress, setSaveAddress] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState<{
    orderNumber: string;
    receiptToken: string;
    sheetsStatus: string;
    totalInr: number;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name);
      setCustomerEmail((prev) => prev || user.email);
      setCustomerPhone((prev) => prev || user.phone);
      if (user.defaultAddress) setDeliveryAddress((prev) => prev || user.defaultAddress || "");
      if (user.defaultCity) setDeliveryCity((prev) => prev || user.defaultCity || "Bengaluru");
      if (user.defaultPincode) setDeliveryPincode((prev) => prev || user.defaultPincode || "560092");
    }
  }, [user]);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          deliveryAddress,
          deliveryCity,
          deliveryPincode,
          deliveryNotes,
          paymentMethod,
          saveAddress,
          items: cart.map((c) => ({ productId: c.product.id, quantity: c.quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not complete checkout.");
      } else {
        setConfirmed({
          orderNumber: data.order.orderNumber,
          receiptToken: data.order.receiptToken,
          sheetsStatus: data.sheetsSync?.status ?? data.order.sheetsSyncStatus,
          totalInr: data.order.totalInr,
        });
        clearCart();
      }
    } catch {
      setError("Network error while placing order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-sm space-y-4">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-700" />
          <h1 className="font-display text-2xl font-extrabold text-[#1b4332]">
            Order Confirmed!
          </h1>
          <p className="text-sm text-slate-700">
            Order Number:{" "}
            <span className="font-mono font-extrabold text-[#1b4332]">
              {confirmed.orderNumber}
            </span>{" "}
            · Total Paid/Pre-ordered: <strong>{formatInr(confirmed.totalInr)}</strong>
          </p>
          <p className="text-xs text-slate-500">
            Google Sheets sync status: <strong>{confirmed.sheetsStatus}</strong>
          </p>

          <div className="grid sm:grid-cols-2 gap-3 pt-2">
            <Link
              href={`/orders/${encodeURIComponent(confirmed.orderNumber)}/invoice?token=${encodeURIComponent(confirmed.receiptToken)}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1b4332] px-4 py-3 text-xs font-extrabold text-white hover:bg-[#2d6a4f]"
            >
              <FileText className="h-4 w-4" /> View Invoice / Receipt
            </Link>
            <Link
              href={`/orders/${encodeURIComponent(confirmed.orderNumber)}?token=${encodeURIComponent(confirmed.receiptToken)}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1b4332] bg-emerald-50 px-4 py-3 text-xs font-extrabold text-[#1b4332] hover:bg-emerald-100"
            >
              <Truck className="h-4 w-4" /> Track Order Status
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center space-y-3">
        <ShoppingBag className="mx-auto h-10 w-10 text-emerald-700" />
        <h1 className="text-xl font-extrabold text-slate-900">No items to check out</h1>
        <Link
          href="/"
          className="inline-flex rounded-xl bg-[#1b4332] px-5 py-2.5 text-xs font-extrabold text-white"
        >
          Return to Storefront
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1b4332]">
            Checkout &amp; Delivery Details
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Enter or confirm your delivery address and instructions to place your pre-order.
          </p>
        </div>
        <Link
          href="/cart"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1b4332] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Cart
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <form
          onSubmit={handleCheckout}
          className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4 text-xs"
        >
          <h2 className="text-base font-extrabold text-[#1b4332]">Customer &amp; Delivery Address</h2>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="chk-name" className="block font-bold text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                id="chk-name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="chk-phone" className="block font-bold text-slate-700 mb-1">
                Phone *
              </label>
              <input
                id="chk-phone"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label htmlFor="chk-email" className="block font-bold text-slate-700 mb-1">
              Email (for invoice &amp; updates) *
            </label>
            <input
              id="chk-email"
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div>
            <label htmlFor="chk-addr" className="block font-bold text-slate-700 mb-1">
              Delivery Address (House / Flat / Society / Street) *
            </label>
            <input
              id="chk-addr"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="chk-city" className="block font-bold text-slate-700 mb-1">
                City *
              </label>
              <input
                id="chk-city"
                value={deliveryCity}
                onChange={(e) => setDeliveryCity(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="chk-pin" className="block font-bold text-slate-700 mb-1">
                6-Digit Pincode *
              </label>
              <input
                id="chk-pin"
                value={deliveryPincode}
                onChange={(e) => setDeliveryPincode(e.target.value)}
                pattern="\d{6}"
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label htmlFor="chk-notes" className="block font-bold text-slate-700 mb-1">
              Delivery Notes (Optional)
            </label>
            <textarea
              id="chk-notes"
              rows={2}
              value={deliveryNotes}
              onChange={(e) => setDeliveryNotes(e.target.value)}
              placeholder="Gate passcode, bottle return note, preferred drop spot..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div>
            <label htmlFor="chk-pay" className="block font-bold text-slate-700 mb-1">
              Pre-Order Confirmation Mode
            </label>
            <select
              id="chk-pay"
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(
                  e.target.value as "PAY_ON_DELIVERY" | "UPI_PREORDER" | "CARD_TEST"
                )
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              <option value="PAY_ON_DELIVERY">Pay on Delivery (Pre-Order)</option>
              <option value="UPI_PREORDER">UPI Pre-Order (Test Mode)</option>
              <option value="CARD_TEST">Card Checkout (Test Mode)</option>
            </select>
          </div>

          {user && (
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={saveAddress}
                onChange={(e) => setSaveAddress(e.target.checked)}
              />
              <span>Save as default delivery address on my account</span>
            </label>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-red-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#1b4332] py-3.5 text-sm font-extrabold text-white hover:bg-[#2d6a4f] disabled:opacity-50"
          >
            {submitting
              ? "Confirming Pre-Order..."
              : `Confirm Pre-Order · ${formatInr(pricing.totalInr)}`}
          </button>
        </form>

        <aside className="lg:col-span-5 rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs space-y-3 text-xs">
          <h2 className="text-base font-extrabold text-[#1b4332]">Order Items ({cart.length})</h2>
          <ul className="space-y-2 border-b border-slate-100 pb-3">
            {cart.map(({ product, quantity }) => (
              <li key={product.id} className="flex justify-between gap-2 text-slate-700">
                <span>
                  <strong>
                    {quantity}× {product.name}
                  </strong>{" "}
                  ({product.unit})
                </span>
                <span className="font-bold shrink-0">
                  {formatInr(product.priceInr * quantity)}
                </span>
              </li>
            ))}
          </ul>
          <div className="space-y-1.5 text-slate-700">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-bold">{formatInr(pricing.subtotalInr)}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery Fee</span>
              <span className="font-bold">
                {pricing.deliveryFeeInr === 0 ? "FREE" : formatInr(pricing.deliveryFeeInr)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>GST / Taxes</span>
              <span className="font-bold">{formatInr(pricing.taxInr)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-extrabold text-[#1b4332]">
              <span>Grand Total</span>
              <span>{formatInr(pricing.totalInr)}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
