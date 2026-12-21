"use client";

import React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  FileText,
  MapPinOff,
  Package,
  XCircle,
} from "lucide-react";
import { ORDER_STATUS_LIST, formatInr, formatTimestamp, getStatusLabel } from "@/lib/constants";
import type { OrderDTO } from "@/types/app";

interface OrderTrackingCardProps {
  order: OrderDTO;
  receiptToken?: string | null;
  phoneParam?: string | null;
}

export function OrderTrackingCard({
  order,
  receiptToken,
  phoneParam,
}: OrderTrackingCardProps) {
  const isCancelled = order.status === "CANCELLED";
  const progressionSteps = ORDER_STATUS_LIST.filter((s) => s.key !== "CANCELLED");
  const currentIdx = progressionSteps.findIndex((s) => s.key === order.status);

  const queryParams = new URLSearchParams();
  if (receiptToken) queryParams.set("token", receiptToken);
  else if (order.receiptToken) queryParams.set("token", order.receiptToken);
  if (phoneParam) queryParams.set("phone", phoneParam);
  const querySuffix = queryParams.toString() ? `?${queryParams.toString()}` : "";

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-mono text-base font-extrabold text-[#1b4332]">
              {order.orderNumber}
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                isCancelled
                  ? "bg-red-100 text-red-900"
                  : order.status === "DELIVERED"
                  ? "bg-emerald-700 text-white"
                  : "bg-emerald-100 text-emerald-950"
              }`}
            >
              {getStatusLabel(order.status)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-600 flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-emerald-700" />
            <span>
              <strong>Last updated:</strong> {formatTimestamp(order.statusUpdatedAt)} · Placed{" "}
              {formatTimestamp(order.createdAt)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-xs text-slate-500">Order Total</div>
            <div className="text-base font-extrabold text-[#1b4332]">
              {formatInr(order.totalInr)}
            </div>
          </div>
          <Link
            href={`/orders/${encodeURIComponent(order.orderNumber)}/invoice${querySuffix}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1b4332] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#2d6a4f]"
          >
            <FileText className="h-4 w-4" /> Invoice
          </Link>
        </div>
      </div>

      {/* Live Location Availability & Fallback Status Tracking Notice */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 flex items-start gap-2.5">
        <MapPinOff className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <strong className="text-slate-900">
            Status-Based Tracking Active (Live GPS Unavailable):
          </strong>{" "}
          No real-time vehicle GPS telemetry feed is connected yet. Updates below reflect verified
          farm &amp; admin fulfillment milestones with exact timestamps.
        </div>
      </div>

      {/* Progress Steps */}
      {isCancelled ? (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-900">
          <XCircle className="h-4 w-4" /> This order was cancelled.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          {progressionSteps.map((step, idx) => {
            const completed = idx <= currentIdx;
            const current = idx === currentIdx;
            return (
              <div
                key={step.key}
                className={`rounded-xl border p-3 text-xs transition ${
                  current
                    ? "border-[#1b4332] bg-emerald-50 text-[#132a13] ring-1 ring-[#1b4332]"
                    : completed
                    ? "border-emerald-200 bg-emerald-50/50 text-emerald-950"
                    : "border-slate-200 bg-slate-50 text-slate-400"
                }`}
              >
                <div className="flex items-center justify-between gap-1 font-extrabold">
                  <span>{step.label}</span>
                  {completed && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />}
                </div>
                <p className="mt-1 text-[11px] leading-snug opacity-85">{step.description}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Items & Delivery Details */}
      <div className="grid gap-4 md:grid-cols-2 text-xs">
        <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
          <h3 className="font-extrabold text-slate-800 flex items-center gap-1.5">
            <Package className="h-4 w-4 text-emerald-700" /> Ordered Items ({order.items.length})
          </h3>
          <ul className="space-y-1.5">
            {order.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-2 text-slate-700">
                <span>
                  <strong>
                    {item.quantity}× {item.productNameSnapshot}
                  </strong>{" "}
                  ({item.unitSnapshot}) ·{" "}
                  <span className="text-slate-500">{item.farmNameSnapshot}</span>
                </span>
                <span className="font-bold shrink-0">{formatInr(item.lineTotalInr)}</span>
              </li>
            ))}
          </ul>
          <div className="border-t border-slate-100 pt-2 space-y-0.5 text-[11px] text-slate-600">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatInr(order.subtotalInr)}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery Fee</span>
              <span>{order.deliveryFeeInr === 0 ? "FREE" : formatInr(order.deliveryFeeInr)}</span>
            </div>
            <div className="flex justify-between">
              <span>Tax</span>
              <span>{formatInr(order.taxInr)}</span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
          <h3 className="font-extrabold text-slate-800">Delivery &amp; Status Audit Log</h3>
          <div className="text-slate-700 space-y-0.5">
            <div>
              <strong>{order.customerName}</strong> ({order.customerPhone})
            </div>
            <div>
              {order.deliveryAddress}, {order.deliveryCity} – {order.deliveryPincode}
            </div>
            {order.deliveryNotes && (
              <div className="text-slate-500 italic">Note: {order.deliveryNotes}</div>
            )}
          </div>

          {order.statusHistory.length > 0 && (
            <div className="border-t border-slate-100 pt-2 space-y-1.5">
              <div className="text-[11px] font-bold uppercase text-slate-500">Status History</div>
              {order.statusHistory.map((h) => (
                <div key={h.id} className="flex justify-between gap-2 text-[11px] text-slate-600">
                  <span>
                    <strong className="text-slate-800">{getStatusLabel(h.status)}</strong>
                    {h.note ? ` — ${h.note}` : ""} ({h.updatedByName})
                  </span>
                  <span className="shrink-0 text-slate-400">{formatTimestamp(h.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
