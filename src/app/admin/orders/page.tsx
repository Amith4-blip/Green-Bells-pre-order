"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Search,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { ORDER_STATUS_LIST, formatInr, formatTimestamp, getStatusLabel } from "@/lib/constants";
import type { AdminOverviewData } from "@/types/admin";

export default function AdminOrdersPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [searchQ, setSearchQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [syncFilter, setSyncFilter] = useState("ALL");
  const [orderNotes, setOrderNotes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadOrders = useCallback(async () => {
    const params = new URLSearchParams();
    if (searchQ.trim()) params.set("q", searchQ.trim());
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    if (syncFilter !== "ALL") params.set("sync", syncFilter);

    const res = await fetch(`/api/admin/overview?${params.toString()}`, { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, [searchQ, statusFilter, syncFilter]);

  useEffect(() => {
    const timer = setTimeout(loadOrders, searchQ ? 180 : 0);
    return () => clearTimeout(timer);
  }, [loadOrders, searchQ]);

  const handleStatusChange = async (orderId: string, nextStatus: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, note: orderNotes[orderId] || "" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: json.error || "Status update failed." });
      } else {
        setFeedback({
          type: "ok",
          text: `Order updated to ${getStatusLabel(nextStatus)} · Google Sheets sync: ${json.sheetsSync?.status}`,
        });
        await loadOrders();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSyncRow = async (orderId: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync_order", orderId }),
      });
      const json = await res.json();
      const st = json.result?.status;
      setFeedback({
        type: st === "SYNCED" ? "ok" : "err",
        text:
          st === "SYNCED"
            ? `Synced row #${json.result.rowNumber} in Google Sheets.`
            : json.result?.error || json.error || "Sync failed.",
      });
      await loadOrders();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold text-slate-900">
          Orders Search, Filters &amp; Status Management
        </h1>
        <button
          type="button"
          onClick={loadOrders}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-xs font-bold text-[#1b4332] hover:bg-emerald-50"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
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
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid gap-2.5 sm:grid-cols-4 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs">
        <div className="sm:col-span-2 relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            aria-label="Search orders"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search order #, customer, phone, or product..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3"
          />
        </div>
        <select
          aria-label="Filter by order status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold"
        >
          <option value="ALL">All Order Statuses</option>
          {ORDER_STATUS_LIST.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by Google Sheets sync status"
          value={syncFilter}
          onChange={(e) => setSyncFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold"
        >
          <option value="ALL">All Sheet Sync States</option>
          <option value="SYNCED">Synced</option>
          <option value="PENDING">Pending</option>
          <option value="FAILED">Failed</option>
          <option value="NOT_CONFIGURED">Not Configured</option>
        </select>
      </div>

      {!data ? (
        <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : data.orders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No matching orders found.
        </div>
      ) : (
        <div className="space-y-3">
          {data.orders.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-extrabold text-[#1b4332]">
                      {order.orderNumber}
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-950">
                      {getStatusLabel(order.status)}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        order.sheetsSyncStatus === "SYNCED"
                          ? "bg-sky-100 text-sky-900"
                          : order.sheetsSyncStatus === "FAILED"
                          ? "bg-red-100 text-red-900"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      Sheet: {order.sheetsSyncStatus}
                      {order.sheetsRowNumber ? ` (Row ${order.sheetsRowNumber})` : ""}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    <strong>{order.customerName}</strong> ({order.customerPhone} ·{" "}
                    {order.customerEmail})
                  </div>
                  <div className="text-xs text-slate-500">
                    {order.deliveryAddress}, {order.deliveryCity} – {order.deliveryPincode}
                    {order.deliveryNotes ? ` · Note: ${order.deliveryNotes}` : ""}
                  </div>
                </div>

                <div className="text-right space-y-1">
                  <div className="text-base font-extrabold text-[#1b4332]">
                    {formatInr(order.totalInr)}
                  </div>
                  <Link
                    href={`/orders/${encodeURIComponent(order.orderNumber)}/invoice?token=${encodeURIComponent(order.receiptToken)}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 hover:underline"
                  >
                    Invoice <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              </div>

              <div className="text-xs text-slate-700">
                {order.items
                  .map(
                    (i) =>
                      `${i.quantity}× ${i.productNameSnapshot} (${i.farmNameSnapshot}) @ ${formatInr(i.unitPriceInr)}`
                  )
                  .join(" · ")}
              </div>

              {order.sheetsLastError && order.sheetsSyncStatus !== "SYNCED" && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
                  <strong>Sheets Sync Note:</strong> {order.sheetsLastError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
                <input
                  aria-label={`Admin status note for ${order.orderNumber}`}
                  placeholder="Status update note..."
                  value={orderNotes[order.id] ?? ""}
                  onChange={(e) =>
                    setOrderNotes((prev) => ({ ...prev, [order.id]: e.target.value }))
                  }
                  className="flex-1 min-w-[180px] rounded-xl border border-slate-300 px-3 py-1.5"
                />
                <select
                  aria-label={`Update status for ${order.orderNumber}`}
                  value={order.status}
                  disabled={busy}
                  onChange={(e) => handleStatusChange(order.id, e.target.value)}
                  className="rounded-xl border border-[#1b4332] bg-emerald-50 px-3 py-1.5 font-bold text-[#1b4332]"
                >
                  {ORDER_STATUS_LIST.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSyncRow(order.id)}
                  className="rounded-xl border border-sky-300 bg-sky-50 px-3 py-1.5 font-bold text-sky-900 hover:bg-sky-100"
                >
                  Sync Row
                </button>
              </div>

              {order.statusHistory.length > 0 && (
                <div className="text-[11px] text-slate-500 space-y-0.5">
                  {order.statusHistory.slice(0, 4).map((h) => (
                    <div key={h.id}>
                      • <strong>{getStatusLabel(h.status)}</strong> ({h.updatedByName}): {h.note} ·{" "}
                      {formatTimestamp(h.createdAt)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
