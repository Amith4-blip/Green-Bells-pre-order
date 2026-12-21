"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Search,
  Plus,
  Minus,
  ShoppingBag,
  MapPin,
  Sprout,
  AlertCircle,
  ArrowRight,
  Clock,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { formatInr } from "@/lib/constants";
import type { CategoryDTO, ProductDTO } from "@/types/app";

export default function StorefrontPage() {
  const { cart, addToCart, setCartItemQty, cartCount, pricing } = useApp();

  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [activeCategory, setActiveCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedQtyMap, setSelectedQtyMap] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (activeCategory !== "all") params.set("category", activeCategory);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      const res = await fetch(`/api/products?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to load farm catalog.");
      }
      const data = await res.json();
      setCategories(data.categories ?? []);
      setProducts(data.products ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load products.");
    } finally {
      setLoading(false);
    }
  }, [activeCategory, searchQuery]);

  useEffect(() => {
    const timer = setTimeout(fetchCatalog, searchQuery ? 180 : 0);
    return () => clearTimeout(timer);
  }, [fetchCatalog, searchQuery]);

  const getCartQuantity = (productId: string) =>
    cart.find((c) => c.product.id === productId)?.quantity ?? 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-[#0d2818] via-[#1b4332] to-[#2d6a4f] p-6 sm:p-8 text-white shadow-md">
        <div className="max-w-3xl space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/30 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-200">
            <Sprout className="h-3.5 w-3.5" /> Direct from Partner Farms · Zero Chemical Residue
          </span>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold leading-tight">
            Pure Harvest. Delivered Fresh From Soil to Home.
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/90">
            Pre-order directly from verified farms around Bengaluru. Free delivery on orders{" "}
            <strong>₹499+</strong> (₹39 flat fee under ₹499). Fresh produce carries 0% GST; packaged
            artisanal pantry items carry 5% GST.
          </p>

          <div className="pt-2">
            <label htmlFor="store-search" className="sr-only">
              Search produce, crates, dairy, or farm names
            </label>
            <div className="relative max-w-xl">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-emerald-800" />
              <input
                id="store-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search greens, A2 milk, tomatoes, honey, or farm name..."
                className="w-full rounded-2xl bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-300"
              />
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Product categories" className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveCategory("all")}
          className={`shrink-0 rounded-xl border px-4 py-2 text-xs font-bold transition ${
            activeCategory === "all"
              ? "border-[#1b4332] bg-[#1b4332] text-white"
              : "border-slate-200 bg-white text-slate-700 hover:border-emerald-400"
          }`}
        >
          All Products
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setActiveCategory(cat.slug)}
            className={`shrink-0 rounded-xl border px-4 py-2 text-xs font-bold transition ${
              activeCategory === cat.slug
                ? "border-[#1b4332] bg-[#1b4332] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-emerald-400"
            }`}
          >
            {cat.name}
          </button>
        ))}
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchCatalog}
            className="rounded-xl bg-red-800 px-3 py-1.5 text-xs font-bold text-white"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center space-y-2">
          <div className="text-3xl">🌱</div>
          <h2 className="text-base font-bold text-slate-800">No products found</h2>
          <p className="text-xs text-slate-500">
            Try clearing your search filter or switching categories.
          </p>
          {(activeCategory !== "all" || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setActiveCategory("all");
                setSearchQuery("");
              }}
              className="mt-2 rounded-xl bg-[#1b4332] px-4 py-2 text-xs font-bold text-white"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <section aria-label="Product catalog" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map((product) => {
            const inCartQty = getCartQuantity(product.id);
            const pickerQty = selectedQtyMap[product.id] ?? 1;
            const outOfStock = product.stockQty <= 0;

            return (
              <article
                key={product.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs hover:border-emerald-400 transition"
              >
                <div className="space-y-3">
                  <Link
                    href={`/products/${encodeURIComponent(product.slug)}`}
                    className="block relative overflow-hidden rounded-xl border border-slate-100 bg-emerald-50/40"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={product.photoUrl}
                      alt={product.name}
                      className="h-44 w-full object-cover"
                    />
                    <span className="absolute left-2.5 top-2.5 rounded-lg bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#1b4332] shadow-xs">
                      {product.category.name}
                    </span>
                    <span
                      className={`absolute right-2.5 top-2.5 rounded-lg px-2.5 py-1 text-[11px] font-bold shadow-xs ${
                        outOfStock
                          ? "bg-red-700 text-white"
                          : "bg-[#1b4332] text-white"
                      }`}
                    >
                      {outOfStock ? "Out of stock" : `${product.stockQty} available`}
                    </span>
                  </Link>

                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/products/${encodeURIComponent(product.slug)}`}
                        className="text-base font-extrabold text-slate-900 hover:text-[#1b4332] hover:underline"
                      >
                        {product.name}
                      </Link>
                      <div className="text-right shrink-0">
                        <div className="text-base font-extrabold text-[#1b4332]">
                          {formatInr(product.priceInr)}
                        </div>
                        <div className="text-[11px] text-slate-500">per {product.unit}</div>
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600 line-clamp-2">
                      {product.description}
                    </p>
                  </div>

                  <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-2.5 text-[11px] text-emerald-950 space-y-1">
                    <div className="flex items-center justify-between gap-2 font-bold">
                      <span className="flex items-center gap-1 truncate">
                        <MapPin className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                        {product.farmProfile.farmName}
                      </span>
                      <span className="shrink-0 text-emerald-800">
                        {product.farmProfile.distanceKm} km
                      </span>
                    </div>
                    <div className="text-emerald-800">
                      Farmer: {product.farmProfile.farmerName} ({product.farmProfile.village})
                    </div>
                    <div className="flex items-center gap-1 text-emerald-700">
                      <Clock className="h-3 w-3 shrink-0" /> {product.harvestNote}
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  {inCartQty > 0 ? (
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-xs font-bold text-emerald-800">In Cart:</span>
                      <div className="flex items-center rounded-xl bg-[#1b4332] text-white">
                        <button
                          type="button"
                          onClick={() => setCartItemQty(product.id, inCartQty - 1)}
                          aria-label={`Decrease ${product.name} in cart`}
                          className="px-3 py-2 hover:bg-white/10 rounded-l-xl"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-3 text-xs font-extrabold">{inCartQty}</span>
                        <button
                          type="button"
                          onClick={() => setCartItemQty(product.id, inCartQty + 1)}
                          disabled={inCartQty >= product.stockQty}
                          aria-label={`Increase ${product.name} in cart`}
                          className="px-3 py-2 hover:bg-white/10 rounded-r-xl disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center rounded-xl border border-slate-300 bg-slate-50">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedQtyMap((prev) => ({
                              ...prev,
                              [product.id]: Math.max(1, pickerQty - 1),
                            }))
                          }
                          aria-label={`Decrease quantity for ${product.name}`}
                          className="px-2.5 py-2 text-slate-700 hover:bg-slate-200 rounded-l-xl"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-extrabold">{pickerQty}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedQtyMap((prev) => ({
                              ...prev,
                              [product.id]: Math.min(product.stockQty, pickerQty + 1),
                            }))
                          }
                          disabled={outOfStock || pickerQty >= product.stockQty}
                          aria-label={`Increase quantity for ${product.name}`}
                          className="px-2.5 py-2 text-slate-700 hover:bg-slate-200 rounded-r-xl disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => addToCart(product, pickerQty)}
                        className="flex-1 rounded-xl bg-[#1b4332] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#2d6a4f] disabled:bg-slate-300 disabled:text-slate-600 transition"
                      >
                        {outOfStock ? "Out of Stock" : "Add to Cart"}
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {cartCount > 0 && (
        <div className="fixed bottom-4 left-1/2 z-30 -translate-x-1/2 w-[92%] max-w-md">
          <Link
            href="/cart"
            className="flex w-full items-center justify-between rounded-2xl bg-[#1b4332] px-5 py-3.5 text-white shadow-2xl border border-emerald-400/30 hover:bg-[#2d6a4f]"
          >
            <div className="flex items-center gap-3 text-left">
              <ShoppingBag className="h-5 w-5 text-emerald-300" />
              <div>
                <div className="text-xs text-emerald-200">
                  {cartCount} {cartCount === 1 ? "item" : "items"} ·{" "}
                  {pricing.deliveryFeeInr === 0 ? "Free delivery" : `+₹${pricing.deliveryFeeInr} delivery`}
                </div>
                <div className="text-sm font-extrabold">{formatInr(pricing.totalInr)}</div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-200">
              Go to Cart <ArrowRight className="h-4 w-4" />
            </span>
          </Link>
        </div>
      )}
    </div>
  );
}
