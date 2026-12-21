import React from "react";
import Link from "next/link";
import {
  ShoppingBag,
  Sprout,
  Shield,
  UserCheck,
  FileText,
  ExternalLink,
} from "lucide-react";

const PAGE_GROUPS = [
  {
    title: "Customer Storefront & Ordering",
    icon: ShoppingBag,
    badge: "Public / Customer",
    links: [
      { href: "/", name: "Storefront Catalog", desc: "Browse products, filter categories, search, and add to cart" },
      { href: "/products/daily-harvest-box", name: "Product Detail Page (Sample)", desc: "Dedicated product page template (/products/[slug])" },
      { href: "/cart", name: "Shopping Cart", desc: "Review items, quantities, delivery fee, and tax estimate" },
      { href: "/checkout", name: "Checkout & Delivery", desc: "Enter delivery address, delivery notes, and place order" },
      { href: "/orders", name: "Order Lookup & History", desc: "View saved orders or look up by Order Number + Phone" },
      { href: "/orders/GB-20261221-1001?token=rcpt-seed-1001", name: "Order Tracking Page (Sample)", desc: "Status timeline & history (/orders/[orderNumber])" },
      { href: "/orders/GB-20261221-1001/invoice?token=rcpt-seed-1001", name: "Printable Invoice (Sample)", desc: "Tax receipt & print/PDF view (/orders/[orderNumber]/invoice)" },
    ],
  },
  {
    title: "Authentication & Accounts",
    icon: UserCheck,
    badge: "All Roles",
    links: [
      { href: "/login", name: "Sign In Page", desc: "Sign in with email/password or seeded demo accounts" },
      { href: "/register", name: "Create Account Page", desc: "Register as a Customer or Partner Farmer" },
    ],
  },
  {
    title: "Farmer Partner Portal",
    icon: Sprout,
    badge: "FARMER Role",
    links: [
      { href: "/farmer", name: "Farmer Overview", desc: "Summary of active listings, open orders, and quick links" },
      { href: "/farmer/products", name: "Farmer Products Manager", desc: "Add, edit, pause/resume, and remove your farm products" },
      { href: "/farmer/orders", name: "Farmer Fulfillment Orders", desc: "View orders with your items and update fulfillment status" },
      { href: "/farmer/profile", name: "Farm Profile & Schedule", desc: "Manage farm name, village, phone, bio, and harvest schedule" },
    ],
  },
  {
    title: "Admin Operations & Google Sheets",
    icon: Shield,
    badge: "ADMIN Role",
    links: [
      { href: "/admin", name: "Admin Overview", desc: "Operations KPIs across orders, stock, users, and Sheets sync" },
      { href: "/admin/orders", name: "Admin Orders Management", desc: "Search, filter, update order statuses, and view audit history" },
      { href: "/admin/products", name: "Admin Product Moderation", desc: "Inspect all farm listings, set stock, and pause/enable SKUs" },
      { href: "/admin/customers", name: "Admin Customers Directory", desc: "View registered buyer accounts and order counts" },
      { href: "/admin/farmers", name: "Admin Farmers Directory", desc: "View partner farms, villages, and product counts" },
      { href: "/admin/sheets", name: "Google Sheets Sync Console", desc: "Inspect config, initialize headers, and retry failed rows" },
    ],
  },
];

export default function AllPagesDirectoryPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1b4332]">
            All Application Pages &amp; Links
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Every customer, farmer, admin, and invoice flow has its own dedicated URL below.
          </p>
        </div>

        <a
          href="/green_bells_business_plan.html"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-extrabold text-[#1b4332] hover:bg-emerald-100"
        >
          <FileText className="h-4 w-4" /> Green Bells Business Plan <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {PAGE_GROUPS.map((group) => {
          const Icon = group.icon;
          return (
            <section
              key={group.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h2 className="text-base font-extrabold text-[#1b4332] flex items-center gap-2">
                  <Icon className="h-5 w-5 text-emerald-700" />
                  {group.title}
                </h2>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-950">
                  {group.badge}
                </span>
              </div>

              <ul className="space-y-2">
                {group.links.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 hover:border-emerald-400 hover:bg-emerald-50/40 transition"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900">{item.name}</div>
                        <div className="text-[11px] text-slate-500 truncate">{item.desc}</div>
                      </div>
                      <code className="shrink-0 rounded bg-slate-100 px-2 py-1 text-[10px] font-bold text-[#1b4332]">
                        {item.href.split("?")[0]}
                      </code>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
