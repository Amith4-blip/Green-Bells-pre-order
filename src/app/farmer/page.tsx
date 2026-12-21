"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Sprout, Package, User, ArrowRight } from "lucide-react";
import { formatInr } from "@/lib/constants";
import type { ProductDTO } from "@/types/app";

export default function FarmerOverviewPage() {
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [orderStats, setOrderStats] = useState({ count: 0, pending: 0, subtotalInr: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [pRes, oRes] = await Promise.all([
          fetch("/api/farmer/products", { cache: "no-store" }),
          fetch("/api/farmer/orders", { cache: "no-store" }),
        ]);
        if (pRes.ok) {
          const pData = await pRes.json();
          setProducts(pData.products ?? []);
        }
        if (oRes.ok) {
          const oData = await oRes.json();
          const list = (oData.orders ?? []) as { status: string; farmerSubtotalInr: number }[];
          setOrderStats({
            count: list.length,
            pending: list.filter((o) => o.status !== "DELIVERED" && o.status !== "CANCELLED").length,
            subtotalInr: list.reduce((sum, o) => sum + o.farmerSubtotalInr, 0),
          });
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const activeProducts = products.filter((p) => !p.isPaused && p.stockQty > 0).length;
  const pausedProducts = products.filter((p) => p.isPaused).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Farm Operations Overview</h1>
        <p className="text-xs text-slate-600">
          Summary of your active catalog listings, open customer pre-orders, and farm settings.
        </p>
      </div>

      {loading ? (
        <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <Link
            href="/farmer/products"
            className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs hover:border-emerald-400 transition space-y-2"
          >
            <div className="flex items-center justify-between text-emerald-700">
              <Sprout className="h-5 w-5" />
              <ArrowRight className="h-4 w-4" />
            </div>
            <div className="text-2xl font-extrabold text-[#1b4332]">
              {activeProducts} Active / {pausedProducts} Paused
            </div>
            <div className="text-xs font-bold text-slate-700">Manage Farm Products</div>
            <p className="text-xs text-slate-500">Add, edit, pause, or update stock quantities.</p>
          </Link>

          <Link
            href="/farmer/orders"
            className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs hover:border-emerald-400 transition space-y-2"
          >
            <div className="flex items-center justify-between text-emerald-700">
              <Package className="h-5 w-5" />
              <ArrowRight className="h-4 w-4" />
            </div>
            <div className="text-2xl font-extrabold text-[#1b4332]">
              {orderStats.pending} Open / {orderStats.count} Total
            </div>
            <div className="text-xs font-bold text-slate-700">
              Fulfillment Orders ({formatInr(orderStats.subtotalInr)})
            </div>
            <p className="text-xs text-slate-500">
              Confirm harvests, mark packed, and dispatch orders.
            </p>
          </Link>

          <Link
            href="/farmer/profile"
            className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs hover:border-emerald-400 transition space-y-2"
          >
            <div className="flex items-center justify-between text-emerald-700">
              <User className="h-5 w-5" />
              <ArrowRight className="h-4 w-4" />
            </div>
            <div className="text-2xl font-extrabold text-[#1b4332]">Profile &amp; Schedule</div>
            <div className="text-xs font-bold text-slate-700">Update Farm Details</div>
            <p className="text-xs text-slate-500">
              Edit village, contact phone, bio, and harvest schedule.
            </p>
          </Link>
        </div>
      )}
    </div>
  );
}
