"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, RefreshCw } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import {
  FARMER_PERMITTED_STATUSES,
  formatInr,
  formatTimestamp,
  getStatusLabel,
} from "@/lib/constants";
import type { OrderItemDTO, OrderStatusHistoryDTO } from "@/types/app";

interface FarmerScopedOrder {
  id: string;
  orderNumber: string;
  customerFirstName: string;
  deliveryCity: string;
  deliveryPincode: string;
  deliveryNotes: string;
  status: string;
  statusUpdatedAt: string;
  createdAt: string;
  items: OrderItemDTO[];
  farmerSubtotalInr: number;
  statusHistory: OrderStatusHistoryDTO[];
}

export default function FarmerOrdersPage() {
  const { user } = useApp();
  const [orders, setOrders] = useState<FarmerScopedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusNotes, setStatusNotes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/farmer/orders", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleStatusUpdate = async (orderId: string, nextStatus: string) => {
    setFeedback(null);
    const res = await fetch(`/api/farmer/orders/${orderId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: nextStatus,
        note: statusNotes[orderId] || "",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "err", text: data.error || "Status update failed." });
    } else {
      setFeedback({
        type: "ok",
        text: `Updated order status to ${getStatusLabel(nextStatus)}.`,
      });
      await loadOrders();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Orders Containing Your Products
          </h1>
          <p className="text-xs text-slate-600">
            Scoped strictly to <strong>{user?.farmProfile?.farmName}</strong>. Customer full
            street addresses and private contact details are masked.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-xs font-bold text-[#1b4332] hover:bg-emerald-50"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Orders
        </button>
      </div>

      {feedback && (
        <div
          role={feedback.type === "err" ? "alert" : "status"}
          className={`flex items-center gap-2 rounded-2xl border p-3.5 text-xs font-bold ${
            feedback.type === "ok"
              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
              : "border-red-300 bg-red-50 text-red-900"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 text-red-700 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {loading ? (
        <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No orders contain your farm&apos;s products yet.
        </div>
      ) : (
        orders.map((order) => (
          <div
            key={order.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-extrabold text-[#1b4332]">
                    {order.orderNumber}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-950">
                    {getStatusLabel(order.status)}
                  </span>
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Recipient: {order.customerFirstName} · Zone: {order.deliveryCity} (
                  {order.deliveryPincode}) · Updated {formatTimestamp(order.statusUpdatedAt)}
                </div>
                {order.deliveryNotes && (
                  <div className="text-xs text-slate-500 italic">Note: {order.deliveryNotes}</div>
                )}
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-500">Your Farm Items Subtotal</div>
                <div className="text-base font-extrabold text-[#1b4332]">
                  {formatInr(order.farmerSubtotalInr)}
                </div>
              </div>
            </div>

            <ul className="space-y-1 text-xs text-slate-700">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between">
                  <span>
                    <strong>
                      {item.quantity}× {item.productNameSnapshot}
                    </strong>{" "}
                    ({item.unitSnapshot})
                  </span>
                  <span className="font-bold">{formatInr(item.lineTotalInr)}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
              <input
                aria-label={`Fulfillment note for ${order.orderNumber}`}
                placeholder="Optional harvest / dispatch note..."
                value={statusNotes[order.id] ?? ""}
                onChange={(e) =>
                  setStatusNotes((prev) => ({ ...prev, [order.id]: e.target.value }))
                }
                className="flex-1 min-w-[200px] rounded-xl border border-slate-300 px-3 py-1.5"
              />
              {FARMER_PERMITTED_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  disabled={order.status === st}
                  onClick={() => handleStatusUpdate(order.id, st)}
                  className={`rounded-xl px-3 py-1.5 font-bold border transition ${
                    order.status === st
                      ? "border-[#1b4332] bg-[#1b4332] text-white"
                      : "border-emerald-300 bg-emerald-50 text-[#1b4332] hover:bg-emerald-100"
                  }`}
                >
                  Mark {getStatusLabel(st)}
                </button>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
