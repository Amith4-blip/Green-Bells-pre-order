"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Sprout, Package, User, Lock } from "lucide-react";
import { useApp } from "@/components/AppProvider";

const FARMER_NAV = [
  { href: "/farmer", label: "Overview", icon: LayoutDashboard },
  { href: "/farmer/products", label: "Products", icon: Sprout },
  { href: "/farmer/orders", label: "Orders", icon: Package },
  { href: "/farmer/profile", label: "Farm Profile", icon: User },
];

export default function FarmerLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, authLoading } = useApp();

  if (authLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="h-40 animate-pulse rounded-2xl bg-white border border-slate-200" />
      </div>
    );
  }

  if (!user || user.role !== "FARMER") {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm space-y-4">
          <Lock className="mx-auto h-10 w-10 text-[#1b4332]" />
          <h1 className="font-display text-2xl font-extrabold text-[#1b4332]">
            Farmer Partner Portal
          </h1>
          <p className="text-sm text-slate-600">
            Sign in with a verified <strong>FARMER</strong> account to manage your farm profile,
            products, and fulfillment orders. Other farmers&apos; data is strictly isolated.
          </p>
          <Link
            href="/login"
            className="inline-flex rounded-xl bg-[#1b4332] px-5 py-3 text-sm font-bold text-white hover:bg-[#2d6a4f]"
          >
            Sign In as Farmer
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-[#1b4332] to-[#2d6a4f] p-6 text-white shadow-md">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-200">
            Farmer Portal · Authorized Farm Scope
          </div>
          <div className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
            {user.farmProfile?.farmName || "Your Farm"}
          </div>
          <p className="text-xs sm:text-sm text-emerald-100 mt-1">
            {user.farmProfile?.farmerName} · {user.farmProfile?.village} ({user.farmProfile?.distanceKm}{" "}
            km)
          </p>
        </div>

        <nav aria-label="Farmer portal sections" className="flex flex-wrap gap-2">
          {FARMER_NAV.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  active
                    ? "bg-white text-[#1b4332]"
                    : "bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                <Icon className="h-4 w-4" /> {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {children}
    </div>
  );
}
