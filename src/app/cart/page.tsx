"use client";

import React from "react";
import Link from "next/link";
import { ShoppingBag, Minus, Plus, Trash2, ArrowLeft, ArrowRight } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { formatInr } from "@/lib/constants";
import { FREE_DELIVERY_THRESHOLD_INR } from "@/lib/pricing";

export default function CartPage() {
  const { cart, setCartItemQty, clearCart, pricing } = useApp();

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1b4332]">
            Shopping Cart
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Review items, quantities, delivery fee, and taxes before proceeding to checkout.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1b4332] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Continue Shopping
        </Link>
      </div>

      {cart.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center space-y-3">
          <ShoppingBag className="mx-auto h-10 w-10 text-emerald-700" />
          <h2 className="text-base font-extrabold text-slate-800">Your cart is empty</h2>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Browse our partner farms&apos; fresh vegetables, tree fruits, A2 dairy, and artisanal
            pantry items.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-[#1b4332] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#2d6a4f]"
          >
            Browse Produce Catalog
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Cart Items */}
          <div className="lg:col-span-8 space-y-3">
            {pricing.freeDeliveryShortfallInr > 0 ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
                Add <strong>{formatInr(pricing.freeDeliveryShortfallInr)}</strong> more to get{" "}
                <strong>FREE delivery</strong> (orders under ₹{FREE_DELIVERY_THRESHOLD_INR} incur a
                ₹39 delivery fee).
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
                Free farm-to-home delivery unlocked!
              </div>
            )}

            {cart.map(({ product, quantity }) => (
              <div
                key={product.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={product.photoUrl}
                    alt={product.name}
                    className="h-16 w-16 rounded-xl object-cover border border-slate-100 shrink-0"
                  />
                  <div className="min-w-0">
                    <h2 className="text-sm font-extrabold text-slate-900 truncate">
                      {product.name}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {product.farmProfile.farmName} · {product.unit} ·{" "}
                      {formatInr(product.priceInr)}
                      {product.category?.taxRatePct > 0
                        ? ` (+${product.category.taxRatePct}% GST)`
                        : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center rounded-xl border border-emerald-700 bg-emerald-50">
                    <button
                      type="button"
                      onClick={() => setCartItemQty(product.id, quantity - 1)}
                      aria-label={`Decrease ${product.name} quantity`}
                      className="p-2 text-[#1b4332] hover:bg-emerald-100 rounded-l-xl"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-3 text-xs font-extrabold text-[#1b4332]">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCartItemQty(product.id, quantity + 1)}
                      disabled={quantity >= product.stockQty}
                      aria-label={`Increase ${product.name} quantity`}
                      className="p-2 text-[#1b4332] hover:bg-emerald-100 rounded-r-xl disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="w-20 text-right text-sm font-extrabold text-[#1b4332]">
                    {formatInr(product.priceInr * quantity)}
                  </div>

                  <button
                    type="button"
                    onClick={() => setCartItemQty(product.id, 0)}
                    aria-label={`Remove ${product.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={clearCart}
              className="text-xs font-bold text-red-700 hover:underline"
            >
              Clear Cart
            </button>
          </div>

          {/* Summary Card */}
          <aside className="lg:col-span-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs space-y-4 text-xs">
            <h2 className="text-base font-extrabold text-[#1b4332]">Order Summary</h2>
            <div className="space-y-2 text-slate-700">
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
                <span>Taxes (5% GST on packaged pantry)</span>
                <span className="font-bold">{formatInr(pricing.taxInr)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold text-[#1b4332]">
                <span>Total</span>
                <span>{formatInr(pricing.totalInr)}</span>
              </div>
            </div>

            <Link
              href="/checkout"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1b4332] py-3.5 text-sm font-extrabold text-white hover:bg-[#2d6a4f]"
            >
              Proceed to Checkout <ArrowRight className="h-4 w-4" />
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
