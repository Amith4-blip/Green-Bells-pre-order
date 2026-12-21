"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Sprout,
  Users,
  Tractor,
  FileSpreadsheet,
  Shield,
  Lock,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";

const ADMIN_NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: Package },
  { href: "/admin/products", label: "Products", icon: Sprout },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/farmers", label: "Farmers", icon: Tractor },
  { href: "/admin/sheets", label: "Google Sheets", icon: FileSpreadsheet },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, authLoading } = useApp();

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="h-40 animate-pulse rounded-2xl bg-white border border-slate-200" />
      </div>
    );
  }

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm space-y-4">
          <Lock className="mx-auto h-10 w-10 text-[#1b4332]" />
          <h1 className="font-display text-2xl font-extrabold text-[#1b4332]">
            Admin Operations Portal
          </h1>
          <p className="text-sm text-slate-600">
            Restricted to authorized <strong>ADMIN</strong> accounts for order oversight, product
            moderation, user management, and Google Sheets sync monitoring.
          </p>
          <Link
            href="/login"
            className="inline-flex rounded-xl bg-[#1b4332] px-5 py-3 text-sm font-bold text-white hover:bg-[#2d6a4f]"
          >
            Sign In as Admin
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
            <Shield className="h-3.5 w-3.5" /> Admin Operations Portal
          </div>
          <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#1b4332]">
            Green Bells Control Center
          </div>
        </div>

        <nav aria-label="Admin portal sections" className="flex flex-wrap gap-2">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? "border-[#1b4332] bg-[#1b4332] text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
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
