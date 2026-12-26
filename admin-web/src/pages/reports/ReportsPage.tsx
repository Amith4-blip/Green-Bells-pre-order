import React, { useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";
import { formatInr } from "../../lib/format";
import type { PaymentReport } from "../../types";

export function ReportsPage() {
  const [report, setReport] = useState<PaymentReport | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch<PaymentReport>("/admin/reports/payments")
      .then(setReport)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load reports"));
  }, []);

  const paidTotal =
    report?.breakdown
      .filter((r) => r.payment_status === "PAID")
      .reduce((acc, r) => acc + Number(r.total_paise), 0) ?? 0;

  const pendingTotal =
    report?.breakdown
      .filter((r) => r.payment_status === "PENDING")
      .reduce((acc, r) => acc + Number(r.total_paise), 0) ?? 0;

  const onlinePaid =
    report?.breakdown
      .filter((r) => r.payment_method === "ONLINE" && r.payment_status === "PAID")
      .reduce((acc, r) => acc + Number(r.total_paise), 0) ?? 0;

  const codPaid =
    report?.breakdown
      .filter((r) => r.payment_method === "COD" && r.payment_status === "PAID")
      .reduce((acc, r) => acc + Number(r.total_paise), 0) ?? 0;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#14532d]">Payment Reports</h1>
        <p className="text-xs text-slate-500">Live totals across COD and verified Razorpay online payments (non-cancelled orders).</p>
      </div>

      {error && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-900">{error}</div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-[#14532d] text-white p-5">
          <div className="text-xs opacity-80 font-semibold">Total Paid Revenue</div>
          <div className="text-2xl font-extrabold mt-1">{formatInr(paidTotal)}</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="text-xs text-slate-500 font-semibold">Online (Paid)</div>
          <div className="text-2xl font-extrabold text-emerald-800 mt-1">{formatInr(onlinePaid)}</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="text-xs text-slate-500 font-semibold">COD (Paid)</div>
          <div className="text-2xl font-extrabold text-emerald-800 mt-1">{formatInr(codPaid)}</div>
        </div>
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5">
          <div className="text-xs text-amber-800 font-semibold">Pending / Unsettled COD</div>
          <div className="text-2xl font-extrabold text-amber-950 mt-1">{formatInr(pendingTotal)}</div>
          <div className="text-[11px] text-amber-800 mt-1">
            Cash with partners: {formatInr(report?.unsettledCodPaise ?? 0)}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-emerald-50 text-[#14532d] uppercase text-[11px]">
            <tr>
              <th className="p-3">Method</th>
              <th className="p-3">Payment Status</th>
              <th className="p-3 text-right">Orders</th>
              <th className="p-3 text-right">Amount (₹)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(report?.breakdown ?? []).map((row) => (
              <tr key={`${row.payment_method}-${row.payment_status}`}>
                <td className="p-3 font-bold">{row.payment_method}</td>
                <td className="p-3 font-semibold">{row.payment_status}</td>
                <td className="p-3 text-right">{row.order_count}</td>
                <td className="p-3 text-right font-extrabold text-[#14532d]">{formatInr(Number(row.total_paise))}</td>
              </tr>
            ))}
            {report && report.breakdown.length === 0 && (
              <tr>
                <td colSpan={4} className="p-6 text-center text-slate-500">No payment data yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
