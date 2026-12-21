"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  MapPin,
  Clock,
  Sprout,
  Minus,
  Plus,
  ShoppingBag,
  AlertCircle,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { formatInr } from "@/lib/constants";
import type { ProductDTO } from "@/types/app";

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { cart, addToCart, setCartItemQty } = useApp();

  const [product, setProduct] = useState<ProductDTO | null>(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(`/api/products/${encodeURIComponent(slug)}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Product not found.");
        } else {
          setProduct(data.product);
        }
      } catch {
        setError("Failed to load product details.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [slug]);

  const inCartQty = product
    ? cart.find((c) => c.product.id === product.id)?.quantity ?? 0
    : 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1b4332] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Storefront
      </Link>

      {loading ? (
        <div className="h-96 animate-pulse rounded-3xl border border-slate-200 bg-white" />
      ) : error || !product ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-900"
        >
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error || "Product unavailable."}</span>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-12 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="md:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-slate-100 bg-emerald-50/40">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={product.photoUrl}
                alt={product.name}
                className="h-72 w-full object-cover"
              />
            </div>
          </div>

          <div className="md:col-span-7 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-950">
                  {product.category.name}
                </span>
                <span
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    product.stockQty > 0
                      ? "bg-[#1b4332] text-white"
                      : "bg-red-700 text-white"
                  }`}
                >
                  {product.stockQty > 0 ? `${product.stockQty} available` : "Out of Stock"}
                </span>
                {product.category.taxRatePct > 0 && (
                  <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
                    {product.category.taxRatePct}% GST
                  </span>
                )}
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1b4332]">
                {product.name}
              </h1>

              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-[#1b4332]">
                  {formatInr(product.priceInr)}
                </span>
                <span className="text-sm text-slate-500">per {product.unit}</span>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">{product.description}</p>

              <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4 text-xs text-emerald-950 space-y-1.5">
                <div className="font-extrabold flex items-center gap-1.5 text-sm">
                  <Sprout className="h-4 w-4 text-emerald-700" />
                  {product.farmProfile.farmName} — {product.farmProfile.farmerName}
                </div>
                <div className="flex items-center gap-1.5 text-emerald-900">
                  <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                  {product.farmProfile.village}, {product.farmProfile.district} (
                  {product.farmProfile.distanceKm} km from Bengaluru)
                </div>
                <div className="flex items-center gap-1.5 text-emerald-800">
                  <Clock className="h-3.5 w-3.5 text-emerald-700" />
                  {product.harvestNote} · {product.farmProfile.harvestSchedule}
                </div>
                {product.farmProfile.bio && (
                  <p className="pt-1 text-emerald-900/85">{product.farmProfile.bio}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100">
              {inCartQty > 0 ? (
                <>
                  <div className="flex items-center rounded-xl bg-[#1b4332] text-white">
                    <button
                      type="button"
                      onClick={() => setCartItemQty(product.id, inCartQty - 1)}
                      aria-label="Decrease cart quantity"
                      className="px-3.5 py-2.5 hover:bg-white/10 rounded-l-xl"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="px-4 text-sm font-extrabold">{inCartQty} in cart</span>
                    <button
                      type="button"
                      onClick={() => setCartItemQty(product.id, inCartQty + 1)}
                      disabled={inCartQty >= product.stockQty}
                      aria-label="Increase cart quantity"
                      className="px-3.5 py-2.5 hover:bg-white/10 rounded-r-xl disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <Link
                    href="/cart"
                    className="inline-flex items-center gap-2 rounded-xl border border-[#1b4332] bg-emerald-50 px-5 py-2.5 text-xs font-extrabold text-[#1b4332] hover:bg-emerald-100"
                  >
                    <ShoppingBag className="h-4 w-4" /> Go to Cart
                  </Link>
                </>
              ) : (
                <>
                  <div className="flex items-center rounded-xl border border-slate-300 bg-slate-50">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="px-3 py-2.5 text-slate-700 hover:bg-slate-200 rounded-l-xl"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="px-4 text-sm font-extrabold">{qty}</span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(product.stockQty, q + 1))}
                      disabled={product.stockQty <= 0 || qty >= product.stockQty}
                      aria-label="Increase quantity"
                      className="px-3 py-2.5 text-slate-700 hover:bg-slate-200 rounded-r-xl disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={product.stockQty <= 0}
                    onClick={() => addToCart(product, qty)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1b4332] px-6 py-3 text-sm font-extrabold text-white hover:bg-[#2d6a4f] disabled:bg-slate-300"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    {product.stockQty <= 0 ? "Out of Stock" : "Add to Cart"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
