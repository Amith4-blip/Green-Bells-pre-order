import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, CheckCircle2, Clock, PackageCheck, UserCheck, MapPin, Phone, AlertCircle } from "lucide-react";
import { apiFetch } from "../../lib/api";
import { formatDateTime, formatInr, statusBadgeClass, statusLabel } from "../../lib/format";
import type { AdminOrder, DeliveryPartner } from "../../types";

const AUTO_REFRESH_MS = 15_000;

export function OrdersPage() {
  const [tab, setTab] = useState<"not_delivered" | "delivered">("not_delivered");
  const [notDelivered, setNotDelivered] = useState<AdminOrder[]>([]);
  const [delivered, setDelivered] = useState<AdminOrder[]>([]);
  const [partners, setPartners] = useState<DeliveryPartner[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const [nd, d, p] = await Promise.all([
        apiFetch<AdminOrder[]>("/admin/orders?status=not_delivered"),
        apiFetch<AdminOrder[]>("/admin/orders?status=delivered"),
        apiFetch<DeliveryPartner[]>("/admin/partners"),
      ]);
      setNotDelivered(nd);
      setDelivered(d);
      setPartners(p.filter((x) => x.is_active));
      setLastUpdated(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load orders");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll(false);
    const id = setInterval(() => loadAll(true), AUTO_REFRESH_MS);
    return () => clearInterval(id);
  }, [loadAll]);

  async function updateStatus(orderId: string, status: string) {
    setBusyId(orderId);
    setError("");
    try {
      await apiFetch(`/admin/orders/${orderId}/status`, {
        method: "POST",
        body: JSON.stringify({ status }),
      });
      await loadAll(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function assignPartner(orderId: string, partnerId: string) {
    if (!partnerId) return;
    setBusyId(orderId);
    setError("");
    try {
      await apiFetch(`/admin/orders/${orderId}/assign-partner`, {
        method: "POST",
        body: JSON.stringify({ partnerId }),
      });
      await loadAll(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Partner assignment failed");
    } finally {
      setBusyId(null);
    }
  }

  async function settleCash(orderId: string, deliveryId: string) {
    setBusyId(orderId);
    setError("");
    try {
      await apiFetch(`/admin/deliveries/${deliveryId}/settle-cash`, {
        method: "POST",
      });
      await loadAll(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record cash handover");
    } finally {
      setBusyId(null);
    }
  }

  const activeOrders = tab === "not_delivered" ? notDelivered : delivered;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#14532d]">Orders Board</h1>
          <p className="text-xs text-slate-500">
            Auto-refreshes every 15s{lastUpdated ? ` · Last updated ${lastUpdated.toLocaleTimeString("en-IN")}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadAll(false)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-bold text-[#14532d] hover:bg-emerald-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Now
        </button>
      </div>

      {/* Signature Admin Tabs: Not yet delivered vs Delivered */}
      <div className="grid grid-cols-2 gap-3 max-w-xl">
        <button
          type="button"
          onClick={() => setTab("not_delivered")}
          className={`flex items-center justify-between rounded-2xl border p-4 text-left transition cursor-pointer ${
            tab === "not_delivered"
              ? "border-[#14532d] bg-[#14532d] text-white shadow-md"
              : "border-slate-200 bg-white text-slate-800 hover:border-emerald-400"
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold opacity-90">
              <Clock className="h-4 w-4" /> Not yet delivered
            </div>
            <div className="mt-1 text-2xl font-extrabold">{notDelivered.length}</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab("delivered")}
          className={`flex items-center justify-between rounded-2xl border p-4 text-left transition cursor-pointer ${
            tab === "delivered"
              ? "border-emerald-700 bg-emerald-700 text-white shadow-md"
              : "border-slate-200 bg-white text-slate-800 hover:border-emerald-400"
          }`}
        >
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold opacity-90">
              <CheckCircle2 className="h-4 w-4" /> Delivered
            </div>
            <div className="mt-1 text-2xl font-extrabold">{delivered.length}</div>
          </div>
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && activeOrders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading orders…
        </div>
      ) : activeOrders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          {tab === "not_delivered"
            ? "All caught up — no pending orders!"
            : "No delivered orders yet."}
        </div>
      ) : (
        <div className="space-y-4">
          {activeOrders.map((order) => (
            <article
              key={order.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
            >
              {/* Header row */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-extrabold text-[#14532d]">{order.order_number}</span>
                  <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass(order.status)}`}>
                    {statusLabel(order.status)}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-800">
                    {order.payment_method}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                      order.is_paid ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {order.is_paid ? "PAID" : "NOT PAID"}
                  </span>
                </div>

                <div className="text-right">
                  <div className="text-lg font-extrabold text-[#14532d]">{formatInr(order.total_paise)}</div>
                  <div className="text-[11px] text-slate-500">
                    Placed: {formatDateTime(order.placed_at)}
                    {order.delivered_at ? ` · Delivered: ${formatDateTime(order.delivered_at)}` : ""}
                  </div>
                </div>
              </div>

              {/* Content grid */}
              <div className="grid gap-4 md:grid-cols-3 text-xs">
                {/* Items */}
                <div className="rounded-xl bg-slate-50 p-3 space-y-1.5">
                  <div className="font-extrabold text-slate-800">Products & Quantities</div>
                  {order.items.map((item, idx) => (
                    <div key={`${item.product_id}-${idx}`} className="flex justify-between gap-2">
                      <span>
                        <strong>{item.quantity}×</strong> {item.name}{" "}
                        <span className="text-slate-500">({item.unit})</span>
                      </span>
                      <span className="font-semibold text-slate-700">{formatInr(item.line_total_paise)}</span>
                    </div>
                  ))}
                  <div className="border-t border-slate-200 pt-1.5 text-[11px] text-slate-500 flex justify-between">
                    <span>Discount: -{formatInr(order.discount_paise)}</span>
                    <span>Delivery: {order.delivery_fee_paise === 0 ? "FREE" : formatInr(order.delivery_fee_paise)}</span>
                  </div>
                </div>

                {/* Customer & Address */}
                <div className="rounded-xl bg-emerald-50/50 p-3 space-y-1.5">
                  <div className="font-extrabold text-[#14532d]">Customer & Address</div>
                  <div className="font-bold text-slate-900">{order.customer_name}</div>
                  <div className="flex items-center gap-1 text-slate-600">
                    <Phone className="h-3 w-3" /> {order.customer_phone}
                  </div>
                  <div className="flex items-start gap-1 text-slate-600">
                    <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-700" />
                    <span>
                      {order.delivery_address_snapshot?.line1}
                      {order.delivery_address_snapshot?.line2 ? `, ${order.delivery_address_snapshot.line2}` : ""}
                      {order.delivery_address_snapshot?.city ? `, ${order.delivery_address_snapshot.city}` : ""}
                      {order.delivery_address_snapshot?.pincode ? ` - ${order.delivery_address_snapshot.pincode}` : ""}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-emerald-800">
                    Slot: {order.slot_snapshot?.slotDate} · {order.slot_snapshot?.label}
                  </div>
                </div>

                {/* Partner & Actions */}
                <div className="rounded-xl bg-slate-50 p-3 space-y-2.5 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="font-extrabold text-slate-800 flex items-center gap-1">
                      <UserCheck className="h-3.5 w-3.5 text-emerald-700" /> Delivery Partner
                    </div>
                    {order.partner_name ? (
                      <div className="text-slate-700">
                        <strong>{order.partner_name}</strong> ({order.partner_phone})
                      </div>
                    ) : (
                      <div className="text-amber-700 font-semibold">Unassigned</div>
                    )}
                    {order.cash_collected_paise ? (
                      <div className="space-y-1.5">
                        <div className="text-[11px] text-emerald-800 font-semibold">
                          COD Cash Collected: {formatInr(order.cash_collected_paise)}{" "}
                          {order.cash_handed_in_at ? "(Settled)" : "(With partner)"}
                        </div>
                        {!order.cash_handed_in_at && order.delivery_id && (
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => settleCash(order.id, order.delivery_id!)}
                            className="rounded-lg bg-amber-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-amber-700 cursor-pointer"
                          >
                            Mark Cash Settled
                          </button>
                        )}
                      </div>
                    ) : null}
                  </div>

                  {tab === "not_delivered" && (
                    <div className="space-y-2">
                      <select
                        aria-label={`Assign partner for ${order.order_number}`}
                        disabled={busyId === order.id}
                        value={order.partner_id ?? ""}
                        onChange={(e) => assignPartner(order.id, e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                      >
                        <option value="">Assign delivery partner…</option>
                        {partners.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.phone})
                          </option>
                        ))}
                      </select>

                      <div className="flex flex-wrap gap-2">
                        {(order.status === "CONFIRMED" || order.status === "DELIVERY_FAILED") && (
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => updateStatus(order.id, "PACKED")}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#14532d] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#166534] cursor-pointer"
                          >
                            <PackageCheck className="h-3.5 w-3.5" /> Mark Packed
                          </button>
                        )}
                        {order.status !== "OUT_FOR_DELIVERY" && (
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => updateStatus(order.id, "CANCELLED")}
                            className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
