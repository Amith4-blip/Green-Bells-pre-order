"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Edit3,
  PauseCircle,
  PlayCircle,
  Trash2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { PRESET_PRODUCT_PHOTOS, formatInr } from "@/lib/constants";
import type { CategoryDTO, ProductDTO } from "@/types/app";

export default function FarmerProductsPage() {
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [prodName, setProdName] = useState("");
  const [prodDesc, setProdDesc] = useState("");
  const [prodCategoryId, setProdCategoryId] = useState("");
  const [prodPhotoUrl, setProdPhotoUrl] = useState(PRESET_PRODUCT_PHOTOS[1].url);
  const [prodPrice, setProdPrice] = useState("80");
  const [prodUnit, setProdUnit] = useState("500 g");
  const [prodStock, setProdStock] = useState("25");
  const [prodHarvestNote, setProdHarvestNote] = useState("Dawn harvest · Delivered under 12 hours");
  const [prodPaused, setProdPaused] = useState(false);

  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/farmer/products", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products ?? []);
        setCategories(data.categories ?? []);
        if (data.categories?.length && !prodCategoryId) {
          setProdCategoryId(data.categories[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [prodCategoryId]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const resetForm = () => {
    setEditingId(null);
    setProdName("");
    setProdDesc("");
    setProdPhotoUrl(PRESET_PRODUCT_PHOTOS[1].url);
    setProdPrice("80");
    setProdUnit("500 g");
    setProdStock("25");
    setProdHarvestNote("Dawn harvest · Delivered under 12 hours");
    setProdPaused(false);
  };

  const startEdit = (p: ProductDTO) => {
    setEditingId(p.id);
    setProdName(p.name);
    setProdDesc(p.description);
    setProdCategoryId(p.categoryId);
    setProdPhotoUrl(p.photoUrl);
    setProdPrice(String(p.priceInr));
    setProdUnit(p.unit);
    setProdStock(String(p.stockQty));
    setProdHarvestNote(p.harvestNote);
    setProdPaused(p.isPaused);
    setFeedback(null);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(
        editingId ? `/api/farmer/products/${editingId}` : "/api/farmer/products",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: prodName,
            description: prodDesc,
            categoryId: prodCategoryId,
            photoUrl: prodPhotoUrl,
            priceInr: Number(prodPrice),
            unit: prodUnit,
            stockQty: Number(prodStock),
            harvestNote: prodHarvestNote,
            isPaused: prodPaused,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Could not save product." });
      } else {
        setFeedback({
          type: "ok",
          text: editingId
            ? `Updated "${data.product.name}".`
            : `Published "${data.product.name}" to storefront.`,
        });
        resetForm();
        await loadProducts();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePause = async (p: ProductDTO) => {
    setFeedback(null);
    const res = await fetch(`/api/farmer/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPaused: !p.isPaused }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "err", text: data.error || "Failed to update status." });
    } else {
      setFeedback({
        type: "ok",
        text: data.product.isPaused
          ? `Paused "${data.product.name}".`
          : `Resumed "${data.product.name}".`,
      });
      await loadProducts();
    }
  };

  const handleDelete = async (p: ProductDTO) => {
    setFeedback(null);
    const res = await fetch(`/api/farmer/products/${p.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "err", text: data.error || "Could not delete product." });
    } else {
      setFeedback({ type: "ok", text: `Removed "${p.name}".` });
      if (editingId === p.id) resetForm();
      await loadProducts();
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold text-slate-900">Manage Your Farm Products</h1>

      {feedback && (
        <div
          role={feedback.type === "err" ? "alert" : "status"}
          className={`flex items-center gap-2 rounded-2xl border p-3.5 text-xs font-bold ${
            feedback.type === "ok"
              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
              : "border-red-300 bg-red-50 text-red-900"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 text-red-700 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <form
          onSubmit={handleSaveProduct}
          className="lg:col-span-5 rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs space-y-3 text-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[#1b4332] flex items-center gap-1.5">
              <Plus className="h-4 w-4" />
              {editingId ? "Edit Product" : "Add Farm Product"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div>
            <label htmlFor="fp-name" className="block font-bold text-slate-700 mb-1">
              Product Name *
            </label>
            <input
              id="fp-name"
              value={prodName}
              onChange={(e) => setProdName(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div>
            <label htmlFor="fp-desc" className="block font-bold text-slate-700 mb-1">
              Description *
            </label>
            <textarea
              id="fp-desc"
              rows={2}
              value={prodDesc}
              onChange={(e) => setProdDesc(e.target.value)}
              required
              minLength={10}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="fp-cat" className="block font-bold text-slate-700 mb-1">
                Category *
              </label>
              <select
                id="fp-cat"
                value={prodCategoryId}
                onChange={(e) => setProdCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="fp-unit" className="block font-bold text-slate-700 mb-1">
                Unit *
              </label>
              <input
                id="fp-unit"
                value={prodUnit}
                onChange={(e) => setProdUnit(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="fp-price" className="block font-bold text-slate-700 mb-1">
                Price (₹) *
              </label>
              <input
                id="fp-price"
                type="number"
                min={5}
                value={prodPrice}
                onChange={(e) => setProdPrice(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold"
              />
            </div>
            <div>
              <label htmlFor="fp-stock" className="block font-bold text-slate-700 mb-1">
                Stock Available *
              </label>
              <input
                id="fp-stock"
                type="number"
                min={0}
                value={prodStock}
                onChange={(e) => setProdStock(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-bold"
              />
            </div>
          </div>

          <div>
            <label htmlFor="fp-photo-preset" className="block font-bold text-slate-700 mb-1">
              Product Photo Preset or URL *
            </label>
            <select
              id="fp-photo-preset"
              value={
                PRESET_PRODUCT_PHOTOS.some((p) => p.url === prodPhotoUrl) ? prodPhotoUrl : ""
              }
              onChange={(e) => {
                if (e.target.value) setProdPhotoUrl(e.target.value);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 mb-2"
            >
              {PRESET_PRODUCT_PHOTOS.map((p) => (
                <option key={p.url} value={p.url}>
                  Preset: {p.label}
                </option>
              ))}
              <option value="">Custom URL below</option>
            </select>
            <input
              aria-label="Custom product photo URL"
              value={prodPhotoUrl}
              onChange={(e) => setProdPhotoUrl(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div>
            <label htmlFor="fp-harvest" className="block font-bold text-slate-700 mb-1">
              Harvest &amp; Delivery Info
            </label>
            <input
              id="fp-harvest"
              value={prodHarvestNote}
              onChange={(e) => setProdHarvestNote(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={prodPaused}
              onChange={(e) => setProdPaused(e.target.checked)}
            />
            <span>Save as paused (hidden from storefront)</span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#1b4332] py-3 text-xs font-extrabold text-white hover:bg-[#2d6a4f] disabled:opacity-50"
          >
            {saving ? "Saving..." : editingId ? "Update Product" : "Add Product"}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-base font-extrabold text-slate-900">
            Authorized Listings ({products.length})
          </h2>
          {loading ? (
            <div className="h-40 animate-pulse rounded-2xl bg-white border border-slate-200" />
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No products added yet.
            </div>
          ) : (
            products.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.photoUrl}
                    alt={p.name}
                    className="h-16 w-16 rounded-xl object-cover border border-slate-100 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900 truncate">{p.name}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          p.isPaused
                            ? "bg-amber-100 text-amber-900"
                            : "bg-emerald-100 text-emerald-900"
                        }`}
                      >
                        {p.isPaused ? "PAUSED" : "ACTIVE"}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      {p.category.name} · {formatInr(p.priceInr)} / {p.unit} · Stock:{" "}
                      <strong>{p.stockQty}</strong>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{p.harvestNote}</div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => startEdit(p)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTogglePause(p)}
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                  >
                    {p.isPaused ? (
                      <>
                        <PlayCircle className="h-3.5 w-3.5" /> Resume
                      </>
                    ) : (
                      <>
                        <PauseCircle className="h-3.5 w-3.5" /> Pause
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(p)}
                    aria-label={`Remove ${p.name}`}
                    className="rounded-xl border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
