import React, { useCallback, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";
import type { OrderIssue } from "../types";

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

export function SecurityPage() {
  const [secret, setSecret] = useState("");
  const [otpauthUrl, setOtpauthUrl] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [msg, setMsg] = useState("");
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    apiFetch<any[]>("/admin/audit-logs").then(setLogs).catch(() => {});
  }, []);

  async function startMfa() {
    const res = await apiFetch<{ secret: string; otpauthUrl: string }>("/auth/admin/mfa/setup", {
      method: "POST",
    });
    setSecret(res.secret);
    setOtpauthUrl(res.otpauthUrl);
    setMsg("");
  }

  async function confirmMfa(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/auth/admin/mfa/verify", {
      method: "POST",
      body: JSON.stringify({ totpCode }),
    });
    setMsg("2FA enabled successfully on your Admin account!");
    setSecret("");
    setTotpCode("");
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-emerald-200 bg-white p-5 space-y-3">
        <h1 className="text-xl font-extrabold text-[#14532d] flex items-center gap-2">
          <ShieldCheck className="h-5 w-5" /> Admin Two-Factor Authentication (2FA)
        </h1>
        <p className="text-xs text-slate-600">Protect the admin panel with Google Authenticator / Authy TOTP codes.</p>
        {msg && <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-xs font-bold text-emerald-900">{msg}</div>}
        {!secret ? (
          <button type="button" onClick={startMfa} className="rounded-xl bg-[#14532d] px-4 py-2 text-xs font-extrabold text-white cursor-pointer">
            Set Up / Rotate 2FA Secret
          </button>
        ) : (
          <form onSubmit={confirmMfa} className="space-y-3 text-xs">
            <div className="rounded-xl bg-slate-50 p-3 font-mono break-all">
              <div><strong>Secret:</strong> {secret}</div>
              <div className="mt-1"><strong>URI:</strong> {otpauthUrl}</div>
            </div>
            <div className="flex gap-2">
              <input
                required
                maxLength={6}
                pattern="[0-9]{6}"
                placeholder="Enter 6-digit code"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <button type="submit" className="rounded-xl bg-emerald-700 px-4 py-2 font-extrabold text-white cursor-pointer">
                Enable 2FA
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
        <div className="p-4 border-b border-slate-100 font-extrabold text-sm text-[#14532d]">Recent Admin Audit Logs</div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[11px] uppercase text-slate-600">
            <tr>
              <th className="p-3">Time</th>
              <th className="p-3">Admin</th>
              <th className="p-3">Action</th>
              <th className="p-3">Entity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="p-3 text-slate-500">{formatDateTime(l.created_at)}</td>
                <td className="p-3 font-semibold">{l.admin_name}</td>
                <td className="p-3 font-bold text-[#14532d]">{l.action}</td>
                <td className="p-3 text-slate-600">{l.entity_type}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
