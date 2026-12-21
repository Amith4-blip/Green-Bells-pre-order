"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { formatInr } from "@/lib/constants";
import type { AdminOverviewData } from "@/types/admin";
import type { ProductDTO } from "@/types/app";

export default function AdminProductsPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});

  const loadProducts = useCallback(async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleTogglePause = async (prod: ProductDTO) => {
    const res = await fetch(`/api/admin/products/${prod.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPaused: !prod.isPaused }),
    });
    if (res.ok) await loadProducts();
  };

  const handleSaveStock = async (prod: ProductDTO) => {
    const qty = Number(stockDrafts[prod.id] ?? prod.stockQty);
    const res = await fetch(`/api/admin/products/${prod.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stockQty: qty }),
    });
    if (res.ok) await loadProducts();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold text-slate-900">
          All Product Listings &amp; Availability
        </h1>
        <button
          type="button"
          onClick={loadProducts}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-xs font-bold text-[#1b4332] hover:bg-emerald-50"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {!data ? (
        <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.products.map((prod) => (
            <div
              key={prod.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs"
            >
              <div className="flex items-center gap-3 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={prod.photoUrl}
                  alt={prod.name}
                  className="h-14 w-14 rounded-xl object-cover border border-slate-100 shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-extrabold text-sm text-slate-900 truncate">{prod.name}</div>
                  <div className="text-slate-600">
                    {prod.farmProfile.farmName} · {formatInr(prod.priceInr)} / {prod.unit}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <input
                  aria-label={`Stock for ${prod.name}`}
                  type="number"
                  min={0}
                  value={stockDrafts[prod.id] ?? String(prod.stockQty)}
                  onChange={(e) =>
                    setStockDrafts((prev) => ({ ...prev, [prod.id]: e.target.value }))
                  }
                  className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-center font-bold"
                />
                <button
                  type="button"
                  onClick={() => handleSaveStock(prod)}
                  className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-bold text-slate-800 hover:bg-slate-100"
                >
                  Set Stock
                </button>
                <button
                  type="button"
                  onClick={() => handleTogglePause(prod)}
                  className={`rounded-xl px-3 py-1.5 font-bold ${
                    prod.isPaused
                      ? "bg-amber-100 text-amber-900"
                      : "bg-emerald-100 text-emerald-900"
                  }`}
                >
                  {prod.isPaused ? "Paused (Enable)" : "Active (Pause)"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
