"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FileSpreadsheet, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react";
import { formatTimestamp } from "@/lib/constants";
import type { AdminOverviewData } from "@/types/admin";

export default function AdminSheetsPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadSheets = useCallback(async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, []);

  useEffect(() => {
    loadSheets();
  }, [loadSheets]);

  const handleAction = async (
    action: "init_headers" | "sync_pending",
    extra?: { forceAll?: boolean }
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: json.error || "Google Sheets action failed." });
      } else if (action === "init_headers") {
        setFeedback({ type: "ok", text: "Initialized Google Sheet column headers (A1:P1)." });
      } else {
        setFeedback({
          type: json.failed === 0 ? "ok" : "err",
          text: `Sync complete: ${json.synced} synced, ${json.failed} failed/unconfigured.${
            json.lastError ? ` Last error: ${json.lastError}` : ""
          }`,
        });
      }
      await loadSheets();
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold text-slate-900">
          Google Sheets Integration &amp; Sync Queue
        </h1>
        <button
          type="button"
          onClick={loadSheets}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-xs font-bold text-[#1b4332] hover:bg-emerald-50"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Status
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

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 space-y-4 text-xs">
          <h2 className="text-base font-extrabold text-[#1b4332] flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5" /> Server-Side Configuration Status
          </h2>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
            <div>
              Configuration:{" "}
              <strong
                className={
                  data.sheetsConfig.configured ? "text-emerald-700" : "text-amber-700"
                }
              >
                {data.sheetsConfig.configured ? "Configured & Ready" : "Missing Credentials"}
              </strong>
            </div>
            <div>
              Target Tab Name: <strong>{data.sheetsConfig.sheetName}</strong>
            </div>
            <div>
              Spreadsheet ID: <code>{data.sheetsConfig.spreadsheetIdMasked ?? "Not set"}</code>
            </div>
            <div>
              Service Account: <code>{data.sheetsConfig.clientEmailMasked ?? "Not set"}</code>
            </div>
            <div>
              Synced / Pending / Failed:{" "}
              <strong>
                {data.stats.syncedCount} / {data.stats.pendingCount} / {data.stats.failedCount}
              </strong>
            </div>
            <div>
              Last Successful Sync:{" "}
              <strong>
                {data.stats.lastSuccessfulSyncAt
                  ? formatTimestamp(data.stats.lastSuccessfulSyncAt)
                  : "Never"}
              </strong>
            </div>
            {data.sheetsConfig.missingEnvVars.length > 0 && (
              <div className="text-amber-900 pt-1">
                Missing env vars: <code>{data.sheetsConfig.missingEnvVars.join(", ")}</code>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAction("init_headers")}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-bold text-slate-800 hover:bg-slate-50"
            >
              Initialize Sheet Headers
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAction("sync_pending")}
              className="rounded-xl bg-[#1b4332] px-4 py-2 font-bold text-white hover:bg-[#2d6a4f]"
            >
              Retry Pending / Failed Orders
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAction("sync_pending", { forceAll: true })}
              className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 font-bold text-[#1b4332] hover:bg-emerald-100"
            >
              Upsert All Orders
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
          <h2 className="text-base font-extrabold text-[#1b4332]">
            Column Schema (Upsert Key: Order Number in Column A)
          </h2>
          <p className="text-slate-600">
            Every order creation or status update searches Column A for the stable{" "}
            <code>Order Number</code> and updates the matching row in place to avoid duplicates.
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {data.sheetsConfig.headers.map((header, idx) => (
              <div
                key={header}
                className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5 font-mono text-[11px]"
              >
                Col {String.fromCharCode(65 + idx)}: {header}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
