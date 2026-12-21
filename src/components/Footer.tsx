import React from "react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="no-print border-t border-emerald-200 bg-white py-8 text-xs text-slate-600">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="space-y-2">
          <div className="text-sm font-extrabold text-[#1b4332]">GREEN BELLS</div>
          <p className="text-[11px] leading-relaxed text-slate-500">
            Farm-to-customer pre-order platform connecting local partner farms directly to urban
            households.
          </p>
          <Link
            href="/pages"
            className="inline-block font-bold text-[#1b4332] hover:underline"
          >
            View All Pages Directory →
          </Link>
        </div>

        <div className="space-y-1.5">
          <div className="font-extrabold text-slate-900">Storefront</div>
          <ul className="space-y-1">
            <li><Link href="/" className="hover:text-[#1b4332] hover:underline">Catalog</Link></li>
            <li><Link href="/cart" className="hover:text-[#1b4332] hover:underline">Shopping Cart</Link></li>
            <li><Link href="/checkout" className="hover:text-[#1b4332] hover:underline">Checkout</Link></li>
            <li><Link href="/orders" className="hover:text-[#1b4332] hover:underline">Track Orders</Link></li>
          </ul>
        </div>

        <div className="space-y-1.5">
          <div className="font-extrabold text-slate-900">Account</div>
          <ul className="space-y-1">
            <li><Link href="/login" className="hover:text-[#1b4332] hover:underline">Sign In</Link></li>
            <li><Link href="/register" className="hover:text-[#1b4332] hover:underline">Create Account</Link></li>
            <li>
              <a
                href="/green_bells_business_plan.html"
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#1b4332] hover:underline"
              >
                Business Plan Deck
              </a>
            </li>
          </ul>
        </div>

        <div className="space-y-1.5">
          <div className="font-extrabold text-slate-900">Farmer Portal</div>
          <ul className="space-y-1">
            <li><Link href="/farmer" className="hover:text-[#1b4332] hover:underline">Farmer Overview</Link></li>
            <li><Link href="/farmer/products" className="hover:text-[#1b4332] hover:underline">Manage Products</Link></li>
            <li><Link href="/farmer/orders" className="hover:text-[#1b4332] hover:underline">Farmer Orders</Link></li>
            <li><Link href="/farmer/profile" className="hover:text-[#1b4332] hover:underline">Farm Profile</Link></li>
          </ul>
        </div>

        <div className="space-y-1.5">
          <div className="font-extrabold text-slate-900">Admin Portal</div>
          <ul className="space-y-1">
            <li><Link href="/admin" className="hover:text-[#1b4332] hover:underline">Admin Overview</Link></li>
            <li><Link href="/admin/orders" className="hover:text-[#1b4332] hover:underline">Orders</Link></li>
            <li><Link href="/admin/products" className="hover:text-[#1b4332] hover:underline">Products</Link></li>
            <li><Link href="/admin/customers" className="hover:text-[#1b4332] hover:underline">Customers</Link></li>
            <li><Link href="/admin/farmers" className="hover:text-[#1b4332] hover:underline">Farmers</Link></li>
            <li><Link href="/admin/sheets" className="hover:text-[#1b4332] hover:underline">Google Sheets</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
