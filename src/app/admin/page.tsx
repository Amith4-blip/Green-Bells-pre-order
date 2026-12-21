"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Package, Sprout, Users, Tractor, FileSpreadsheet } from "lucide-react";
import { formatInr, formatTimestamp } from "@/lib/constants";
import type { AdminOverviewData } from "@/types/admin";

export default function AdminOverviewPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/admin/overview", { cache: "no-store" });
        if (res.ok) setData(await res.json());
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading || !data) {
    return <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Operations Overview</h1>
        <p className="text-xs text-slate-600">
          Real-time snapshot across orders, product inventory, customers, farmers, and Google Sheets sync.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Orders &amp; Revenue</div>
          <div className="text-xl font-extrabold text-[#1b4332] mt-1">
            {formatInr(data.stats.totalRevenueInr)}
          </div>
          <div className="text-[11px] text-slate-500">{data.stats.totalOrders} orders</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Catalog Listings</div>
          <div className="text-xl font-extrabold text-[#1b4332] mt-1">
            {data.stats.activeProducts} / {data.stats.totalProducts}
          </div>
          <div className="text-[11px] text-slate-500">Active &amp; in-stock SKUs</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Farmers / Customers</div>
          <div className="text-xl font-extrabold text-[#1b4332] mt-1">
            {data.stats.totalFarmers} / {data.stats.totalCustomers}
          </div>
          <div className="text-[11px] text-slate-500">Verified farms / buyers</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Sheets Synced</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1">
            {data.stats.syncedCount}
          </div>
          <div className="text-[11px] text-slate-500">
            {data.stats.lastSuccessfulSyncAt
              ? `Last: ${formatTimestamp(data.stats.lastSuccessfulSyncAt)}`
              : "No sync yet"}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Pending / Failed</div>
          <div className="text-xl font-extrabold text-amber-700 mt-1">
            {data.stats.pendingCount} / {data.stats.failedCount}
          </div>
          <div className="text-[11px] text-slate-500">
            {data.sheetsConfig.configured ? "Credentials active" : "Credentials missing"}
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          {
            href: "/admin/orders",
            icon: Package,
            title: "Orders",
            desc: "Search, filter, update order statuses, and inspect history.",
          },
          {
            href: "/admin/products",
            icon: Sprout,
            title: "Products",
            desc: "Review all farm listings, pause/enable SKUs, and adjust stock.",
          },
          {
            href: "/admin/customers",
            icon: Users,
            title: "Customers",
            desc: "Inspect registered buyer accounts and order counts.",
          },
          {
            href: "/admin/farmers",
            icon: Tractor,
            title: "Farmers",
            desc: "Inspect partner farms, villages, and product counts.",
          },
          {
            href: "/admin/sheets",
            icon: FileSpreadsheet,
            title: "Google Sheets",
            desc: "Check API config, initialize headers, and retry failed rows.",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs hover:border-emerald-400 transition space-y-2"
            >
              <div className="flex items-center justify-between text-[#1b4332]">
                <Icon className="h-5 w-5" />
                <ArrowRight className="h-4 w-4" />
              </div>
              <div className="text-sm font-extrabold text-slate-900">{card.title}</div>
              <p className="text-xs text-slate-500">{card.desc}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
