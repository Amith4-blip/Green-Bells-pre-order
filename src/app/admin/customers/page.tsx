"use client";

import React, { useEffect, useState } from "react";
import type { AdminOverviewData } from "@/types/admin";

export default function AdminCustomersPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);

  useEffect(() => {
    fetch("/api/admin/overview", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) setData(json);
      });
  }, []);

  if (!data) {
    return <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />;
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold text-slate-900">
        Registered Customers ({data.customers.length})
      </h1>

      <div className="grid gap-3 md:grid-cols-2 text-xs">
        {data.customers.map((c) => (
          <div
            key={c.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-1"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-extrabold text-sm text-slate-900">{c.name}</div>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-900">
                {c._count.orders} orders
              </span>
            </div>
            <div className="text-slate-600">
              {c.email} · {c.phone}
            </div>
            <div className="text-slate-500">
              {c.defaultAddress || "No saved address"}
              {c.defaultCity ? ` (${c.defaultCity})` : ""}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
