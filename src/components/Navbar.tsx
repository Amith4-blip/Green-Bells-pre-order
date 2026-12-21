"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingBag, User, LogOut, FileText, Sprout } from "lucide-react";
import { useApp } from "./AppProvider";
import { formatInr } from "@/lib/constants";

const LINKS = [
  { href: "/", label: "Storefront", matchPrefix: false },
  { href: "/orders", label: "Track Orders", matchPrefix: true },
  { href: "/farmer", label: "Farmer Portal", matchPrefix: true },
  { href: "/admin", label: "Admin Portal", matchPrefix: true },
  { href: "/pages", label: "All Pages", matchPrefix: false },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, cartCount, pricing, logout } = useApp();

  const isLinkActive = (href: string, matchPrefix: boolean) => {
    if (href === "/") return pathname === "/";
    return matchPrefix ? pathname.startsWith(href) : pathname === href;
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-emerald-200 bg-white/95 backdrop-blur-md shadow-xs">
      <div className="bg-[#1b4332] px-4 py-1.5 text-[11px] text-emerald-100">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            <Sprout className="h-3.5 w-3.5 text-emerald-300" />
            <span>Green Bells Farm-to-Home · Zero-Chemical Dawn Harvest · Free delivery ₹499+</span>
          </div>
          <a
            href="/green_bells_business_plan.html"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 font-semibold text-white hover:bg-white/20"
          >
            <FileText className="h-3 w-3" /> Business Plan
          </a>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#1b4332] to-[#40916c] text-white font-extrabold shadow-sm">
            GB
          </div>
          <div className="leading-tight">
            <div className="text-sm font-extrabold tracking-tight text-[#1b4332]">
              GREEN BELLS
            </div>
            <div className="text-[11px] font-semibold text-emerald-700">
              Farm-to-Customer Ordering
            </div>
          </div>
        </Link>

        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1 rounded-xl bg-slate-100 p-1">
          {LINKS.map((link) => {
            const active = isLinkActive(link.href, link.matchPrefix);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? "bg-[#1b4332] text-white shadow-xs"
                    : "text-slate-700 hover:bg-white hover:text-[#1b4332]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <div className="flex items-center gap-1.5">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
              >
                <User className="h-3.5 w-3.5 text-emerald-700" />
                <span className="max-w-[95px] truncate">{user.name.split(" ")[0]}</span>
                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-900">
                  {user.role}
                </span>
              </Link>
              <button
                type="button"
                onClick={logout}
                aria-label="Sign out"
                title="Sign out"
                className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-red-50 hover:text-red-700"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-[#1b4332] hover:bg-emerald-100"
              >
                <User className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </Link>
              <Link
                href="/register"
                className="hidden sm:inline-flex items-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Register
              </Link>
            </div>
          )}

          <Link
            href="/cart"
            aria-label="View shopping cart"
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold shadow-sm transition ${
              pathname === "/cart" || pathname === "/checkout"
                ? "bg-[#2d6a4f] text-white ring-2 ring-emerald-300"
                : "bg-[#1b4332] text-white hover:bg-[#2d6a4f]"
            }`}
          >
            <ShoppingBag className="h-4 w-4 text-emerald-300" />
            {cartCount > 0 ? (
              <span>
                {cartCount} · {formatInr(pricing.totalInr)}
              </span>
            ) : (
              <span>Cart</span>
            )}
          </Link>
        </div>
      </div>

      {/* Mobile navigation */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-1.5 overflow-x-auto border-t border-slate-100 px-4 py-2 no-scrollbar"
      >
        {LINKS.map((link) => {
          const active = isLinkActive(link.href, link.matchPrefix);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold ${
                active ? "bg-[#1b4332] text-white" : "bg-slate-100 text-slate-700"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
        <Link
          href="/cart"
          className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold ${
            pathname === "/cart" ? "bg-[#1b4332] text-white" : "bg-slate-100 text-slate-700"
          }`}
        >
          Cart ({cartCount})
        </Link>
      </nav>
    </header>
  );
}
