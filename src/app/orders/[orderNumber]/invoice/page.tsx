"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Printer, ArrowLeft, AlertCircle } from "lucide-react";
import { formatInr, formatTimestamp, getStatusLabel } from "@/lib/constants";
import type { OrderDTO } from "@/types/app";

export default function OrderInvoicePage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = use(params);
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const phone = searchParams.get("phone");

  const [order, setOrder] = useState<OrderDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const qs = new URLSearchParams({ orderNumber });
        if (token) qs.set("token", token);
        if (phone) qs.set("phone", phone);
        const res = await fetch(`/api/orders?${qs.toString()}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Unable to load invoice.");
        } else {
          setOrder(data.order);
        }
      } catch {
        setError("Network error while loading invoice.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [orderNumber, phone, token]);

  const trackSuffix = token
    ? `?token=${encodeURIComponent(token)}`
    : phone
    ? `?phone=${encodeURIComponent(phone)}`
    : "";

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 space-y-4">
      <div className="no-print flex items-center justify-between gap-3">
        <Link
          href={`/orders/${encodeURIComponent(orderNumber)}${trackSuffix}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1b4332] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Order Tracking
        </Link>

        {order && (
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1b4332] px-4 py-2 text-xs font-bold text-white hover:bg-[#2d6a4f]"
          >
            <Printer className="h-4 w-4" /> Print / Save PDF Invoice
          </button>
        )}
      </div>

      {loading ? (
        <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900"
        >
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : order ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <div className="text-xl font-extrabold text-[#1b4332]">GREEN BELLS AGRITECH</div>
              <p className="text-xs text-slate-600">
                Farm-to-Home Supply Chain · Bengaluru, Karnataka
              </p>
              <p className="text-xs text-slate-500">Order Receipt &amp; Tax Summary</p>
            </div>

            <div className="text-left sm:text-right text-xs space-y-1">
              <div className="text-sm font-extrabold font-mono text-[#1b4332]">
                {order.orderNumber}
              </div>
              <div className="text-slate-600">
                Issued: {formatTimestamp(order.createdAt)}
              </div>
              <div>
                Status:{" "}
                <span className="font-bold text-emerald-800">{getStatusLabel(order.status)}</span>
              </div>
            </div>
          </div>

          {/* Bill To / Delivery */}
          <div className="grid gap-4 sm:grid-cols-2 text-xs">
            <div className="rounded-xl bg-slate-50 p-4 space-y-1">
              <div className="font-extrabold uppercase tracking-wider text-slate-500">
                Deliver To
              </div>
              <div className="font-bold text-slate-900">{order.customerName}</div>
              <div>{order.deliveryAddress}</div>
              <div>
                {order.deliveryCity} – {order.deliveryPincode}
              </div>
              <div>Phone: {order.customerPhone}</div>
              <div>Email: {order.customerEmail}</div>
            </div>

            <div className="rounded-xl bg-slate-50 p-4 space-y-1">
              <div className="font-extrabold uppercase tracking-wider text-slate-500">
                Order &amp; Payment Info
              </div>
              <div>
                Payment Mode: <strong>{order.paymentMethod.replace(/_/g, " ")}</strong>
              </div>
              <div>
                Payment Status: <strong>{order.paymentStatus.replace(/_/g, " ")}</strong>
              </div>
              <div>
                Delivery Notes: <span>{order.deliveryNotes || "None"}</span>
              </div>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b-2 border-[#1b4332] text-[#1b4332] uppercase">
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 pr-3">Farm Origin</th>
                  <th className="py-2 pr-3">Unit</th>
                  <th className="py-2 pr-3 text-right">Qty</th>
                  <th className="py-2 pr-3 text-right">Price</th>
                  <th className="py-2 pr-3 text-right">GST</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item) => (
                  <tr key={item.id} className="border-b border-slate-100">
                    <td className="py-2.5 pr-3 font-bold text-slate-900">
                      {item.productNameSnapshot}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{item.farmNameSnapshot}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{item.unitSnapshot}</td>
                    <td className="py-2.5 pr-3 text-right">{item.quantity}</td>
                    <td className="py-2.5 pr-3 text-right">{formatInr(item.unitPriceInr)}</td>
                    <td className="py-2.5 pr-3 text-right">{item.taxRatePct}%</td>
                    <td className="py-2.5 text-right font-bold">{formatInr(item.lineTotalInr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-full max-w-xs space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-700">
                <span>Subtotal</span>
                <span className="font-bold">{formatInr(order.subtotalInr)}</span>
              </div>
              <div className="flex justify-between text-slate-700">
                <span>Delivery Fee</span>
                <span className="font-bold">
                  {order.deliveryFeeInr === 0 ? "FREE (₹0)" : formatInr(order.deliveryFeeInr)}
                </span>
              </div>
              <div className="flex justify-between text-slate-700">
                <span>GST / Taxes</span>
                <span className="font-bold">{formatInr(order.taxInr)}</span>
              </div>
              <div className="flex justify-between border-t-2 border-[#1b4332] pt-2 text-base font-extrabold text-[#1b4332]">
                <span>Grand Total</span>
                <span>{formatInr(order.totalInr)}</span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 text-[11px] text-slate-500 text-center">
            Thank you for supporting direct zero-chemical farmers with Green Bells.
          </div>
        </div>
      ) : null}
    </div>
  );
}
