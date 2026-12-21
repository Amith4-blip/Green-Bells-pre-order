"use client";

import React, { useEffect, useState } from "react";
import type { AdminOverviewData } from "@/types/admin";

export default function AdminFarmersPage() {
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
        Partner Farmers ({data.farmers.length})
      </h1>

      <div className="grid gap-3 md:grid-cols-2 text-xs">
        {data.farmers.map((f) => (
          <div
            key={f.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-1"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-extrabold text-sm text-slate-900">
                {f.farmName} — {f.farmerName}
              </div>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-900">
                {f._count.products} products
              </span>
            </div>
            <div className="text-slate-600">
              {f.village} ({f.distanceKm} km) · {f.phone}
            </div>
            <div className="text-slate-500">{f.user.email}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
