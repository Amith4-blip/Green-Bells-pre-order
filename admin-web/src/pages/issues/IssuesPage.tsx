import React, { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";
import { formatDateTime } from "../../lib/format";
import type { OrderIssue } from "../../types";

export function IssuesPage() {
  const [issues, setIssues] = useState<OrderIssue[]>([]);

  const load = useCallback(async () => {
    setIssues(await apiFetch<OrderIssue[]>("/admin/issues"));
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  async function resolve(id: string, status: string) {
    await apiFetch(`/admin/issues/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status, adminNote: `Marked ${status} by admin` }),
    });
    await load();
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#14532d]">Damaged / Stale Item Reports</h1>
        <p className="text-xs text-slate-500">Review customer complaints and approve refund or replacement.</p>
      </div>
      <div className="space-y-3">
        {issues.map((i) => (
          <div key={i.id} className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="font-extrabold text-[#14532d]">{i.order_number} · {i.issue_type}</div>
              <div className="text-slate-700">{i.description}</div>
              <div className="text-slate-500">{i.customer_name} ({i.customer_phone}) · {formatDateTime(i.created_at)}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-slate-100 px-2.5 py-1 font-bold">{i.status}</span>
              {i.status === "OPEN" && (
                <>
                  <button type="button" onClick={() => resolve(i.id, "APPROVED_REFUND")} className="rounded-lg bg-emerald-700 px-2.5 py-1.5 font-bold text-white cursor-pointer">Refund</button>
                  <button type="button" onClick={() => resolve(i.id, "APPROVED_REPLACEMENT")} className="rounded-lg bg-blue-700 px-2.5 py-1.5 font-bold text-white cursor-pointer">Replace</button>
                  <button type="button" onClick={() => resolve(i.id, "REJECTED")} className="rounded-lg border border-red-300 px-2.5 py-1.5 font-bold text-red-700 cursor-pointer">Reject</button>
                </>
              )}
            </div>
          </div>
        ))}
        {issues.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No open customer issues.
          </div>
        )}
      </div>
    </div>
  );
}
