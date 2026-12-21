"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Search, RefreshCw, AlertCircle, Lock } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { OrderTrackingCard } from "@/components/OrderTrackingCard";
import type { OrderDTO } from "@/types/app";

export default function OrdersTrackingPage() {
  const { user } = useApp();
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [loading, setLoading] = useState(false);

  const [lookupOrderNo, setLookupOrderNo] = useState("");
  const [lookupPhone, setLookupPhone] = useState("");
  const [lookupResult, setLookupResult] = useState<OrderDTO | null>(null);
  const [lookupError, setLookupError] = useState("");
  const [searching, setSearching] = useState(false);

  const loadMyOrders = useCallback(async () => {
    if (!user) {
      setOrders([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadMyOrders();
  }, [loadMyOrders]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError("");
    setLookupResult(null);
    setSearching(true);
    try {
      const params = new URLSearchParams({
        orderNumber: lookupOrderNo.trim(),
        phone: lookupPhone.trim(),
      });
      const res = await fetch(`/api/orders?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setLookupError(data.error || "Order not found or phone did not match.");
      } else {
        setLookupResult(data.order);
      }
    } catch {
      setLookupError("Network error while looking up order.");
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1b4332]">
            Order Status &amp; Tracking
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Track farm harvest status, view timestamped history, and download order invoices.
          </p>
        </div>

        {user && (
          <button
            type="button"
            onClick={loadMyOrders}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-xs font-bold text-[#1b4332] hover:bg-emerald-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Orders
          </button>
        )}
      </div>

      <section className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs space-y-3">
        <h2 className="text-sm font-extrabold text-[#1b4332]">
          Look Up Any Order by Order Number &amp; Phone
        </h2>
        <form onSubmit={handleLookup} className="grid gap-2.5 sm:grid-cols-3 text-xs">
          <div>
            <label htmlFor="lookup-order" className="block font-semibold text-slate-700 mb-1">
              Order Number
            </label>
            <input
              id="lookup-order"
              value={lookupOrderNo}
              onChange={(e) => setLookupOrderNo(e.target.value)}
              placeholder="e.g. GB-20261221-1001"
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="lookup-phone" className="block font-semibold text-slate-700 mb-1">
              Customer Phone Number
            </label>
            <input
              id="lookup-phone"
              value={lookupPhone}
              onChange={(e) => setLookupPhone(e.target.value)}
              placeholder="e.g. +91 98450 11223"
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={searching}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1b4332] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#2d6a4f] disabled:opacity-50"
            >
              <Search className="h-4 w-4" /> {searching ? "Searching..." : "Track Order"}
            </button>
          </div>
        </form>

        {lookupError && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{lookupError}</span>
          </div>
        )}

        {lookupResult && (
          <div className="pt-2">
            <OrderTrackingCard order={lookupResult} phoneParam={lookupPhone.trim()} />
          </div>
        )}
      </section>

      {!user ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
          <Lock className="mx-auto h-8 w-8 text-emerald-700" />
          <h2 className="text-base font-extrabold text-slate-900">
            Sign in to see your saved order history
          </h2>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Customer addresses and contact details are protected. Sign in or use the lookup form
            above with your Order Number and Phone Number.
          </p>
          <Link
            href="/login"
            className="inline-flex rounded-xl bg-[#1b4332] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#2d6a4f]"
          >
            Sign In
          </Link>
        </section>
      ) : loading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          You have not placed any orders yet.
        </div>
      ) : (
        <section className="space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">
            Your Orders ({orders.length})
          </h2>
          {orders.map((order) => (
            <OrderTrackingCard key={order.id} order={order} receiptToken={order.receiptToken} />
          ))}
        </section>
      )}
    </div>
  );
}
