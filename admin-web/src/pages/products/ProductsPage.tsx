import React, { useCallback, useEffect, useState } from "react";
import { Plus, Upload, Trash2, Pencil, AlertCircle } from "lucide-react";
import { apiFetch, uploadProductPhotoToS3 } from "../../lib/api";
import { formatInr, rupeesToPaise } from "../../lib/format";
import type { Category, Farmer, Product } from "../../types";

export function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [includeRemoved, setIncludeRemoved] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Product | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [unit, setUnit] = useState("1 kg");
  const [priceRupees, setPriceRupees] = useState("60");
  const [offerPercent, setOfferPercent] = useState("0");
  const [stockQty, setStockQty] = useState("50");
  const [categoryId, setCategoryId] = useState("");
  const [farmerId, setFarmerId] = useState("");
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const [p, c, f] = await Promise.all([
        apiFetch<Product[]>(`/admin/products?includeRemoved=${includeRemoved}`),
        apiFetch<Category[]>("/categories"),
        apiFetch<Farmer[]>("/admin/farmers"),
      ]);
      setProducts(p);
      setCategories(c);
      setFarmers(f);
      if (!categoryId && c[0]) setCategoryId(c[0].id);
      if (!farmerId && f[0]) setFarmerId(f[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load products");
    }
  }, [includeRemoved, categoryId, farmerId]);

  useEffect(() => {
    load();
  }, [load]);

  function openNew() {
    setEditing(null);
    setName("");
    setDescription("");
    setUnit("1 kg");
    setPriceRupees("60");
    setOfferPercent("0");
    setStockQty("50");
    setShowForm(true);
  }

  function openEdit(p: Product) {
    setEditing(p);
    setName(p.name);
    setDescription(p.description ?? "");
    setUnit(p.unit);
    setPriceRupees(String(p.pricePaise / 100));
    setOfferPercent(String(p.offerPercent));
    setStockQty(String(p.stockQty));
    setCategoryId(p.category.id);
    setFarmerId(p.farmer.id);
    setShowForm(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const payload = {
      name: name.trim(),
      description: description.trim(),
      unit: unit.trim(),
      pricePaise: rupeesToPaise(priceRupees),
      offerPercent: Number(offerPercent) || 0,
      stockQty: Number(stockQty) || 0,
      categoryId,
      farmerId,
    };
    try {
      if (editing) {
        await apiFetch(`/admin/products/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch("/admin/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save product");
    }
  }

  async function softRemove(id: string) {
    if (!window.confirm("Remove this product from the shop? It will stay visible inside past orders.")) return;
    setError("");
    try {
      await apiFetch(`/admin/products/${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove product");
    }
  }

  async function handlePhotoUpload(productId: string, file: File | undefined) {
    if (!file) return;
    setUploadingId(productId);
    setError("");
    try {
      await uploadProductPhotoToS3(productId, file);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Photo upload failed");
    } finally {
      setUploadingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#14532d]">Products Catalogue</h1>
          <p className="text-xs text-slate-500">Add, edit, rename, set offers/stock, upload S3 photos, or hide products.</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={includeRemoved}
              onChange={(e) => setIncludeRemoved(e.target.checked)}
            />
            Show removed
          </label>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#14532d] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#166534] cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add Product
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showForm && (
        <form onSubmit={save} className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-4 text-sm font-extrabold text-[#14532d]">
            {editing ? `Edit Product: ${editing.name}` : "New Product"}
          </div>
          <label className="space-y-1 text-xs font-bold">
            <span>Product Name</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </label>
          <label className="space-y-1 text-xs font-bold">
            <span>Category</span>
            <select required value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs">
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-xs font-bold">
            <span>Farmer</span>
            <select required value={farmerId} onChange={(e) => setFarmerId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs">
              {farmers.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.village})</option>)}
            </select>
          </label>
          <label className="space-y-1 text-xs font-bold">
            <span>Unit (e.g. 500 g, 1 kg, 1 L)</span>
            <input required value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </label>
          <label className="space-y-1 text-xs font-bold">
            <span>Price (₹)</span>
            <input type="number" step="0.01" min="1" required value={priceRupees} onChange={(e) => setPriceRupees(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </label>
          <label className="space-y-1 text-xs font-bold">
            <span>Offer (%)</span>
            <input type="number" step="0.5" min="0" max="100" value={offerPercent} onChange={(e) => setOfferPercent(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </label>
          <label className="space-y-1 text-xs font-bold">
            <span>Stock Qty</span>
            <input type="number" min="0" required value={stockQty} onChange={(e) => setStockQty(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </label>
          <label className="space-y-1 text-xs font-bold sm:col-span-2 lg:col-span-4">
            <span>Description</span>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </label>
          <div className="sm:col-span-2 lg:col-span-4 flex gap-2 justify-end">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#14532d] px-4 py-2 text-xs font-extrabold text-white cursor-pointer">
              Save Product
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="bg-emerald-50 text-[#14532d] uppercase text-[11px]">
            <tr>
              <th className="p-3">Photo</th>
              <th className="p-3">Product</th>
              <th className="p-3">Farmer</th>
              <th className="p-3">Price / Offer</th>
              <th className="p-3">Stock</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.map((p) => (
              <tr key={p.id} className={p.deletedAt ? "bg-slate-50 opacity-70" : ""}>
                <td className="p-3">
                  {p.images[0] ? (
                    <img src={p.images[0].url} alt={p.name} className="h-12 w-12 rounded-xl object-cover border border-slate-200" />
                  ) : (
                    <div className="h-12 w-12 rounded-xl bg-emerald-50 border border-dashed border-emerald-300 flex items-center justify-center text-[10px] text-emerald-700 font-bold">
                      No img
                    </div>
                  )}
                </td>
                <td className="p-3">
                  <div className="font-extrabold text-slate-900">{p.name}</div>
                  <div className="text-slate-500">{p.category.name} · {p.unit}</div>
                </td>
                <td className="p-3">
                  <div className="font-semibold">{p.farmer.name}</div>
                  <div className="text-slate-500">{p.farmer.village}</div>
                </td>
                <td className="p-3">
                  <div className="font-extrabold text-[#14532d]">{formatInr(p.effectivePricePaise)}</div>
                  {p.offerPercent > 0 && (
                    <div className="text-[11px] text-slate-500">
                      <span className="line-through">{formatInr(p.pricePaise)}</span>{" "}
                      <span className="text-emerald-700 font-bold">{p.offerPercent}% OFF</span>
                    </div>
                  )}
                </td>
                <td className="p-3">
                  <span className={`font-extrabold ${p.stockQty <= p.lowStockThreshold ? "text-red-700" : "text-slate-800"}`}>
                    {p.stockQty}
                  </span>
                </td>
                <td className="p-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${p.deletedAt ? "bg-red-100 text-red-800" : p.isActive ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>
                    {p.deletedAt ? "Removed" : p.isActive ? "Active" : "Hidden"}
                  </span>
                </td>
                <td className="p-3">
                  <div className="flex justify-end items-center gap-1.5">
                    {!p.deletedAt && (
                      <>
                        <label className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 px-2.5 py-1.5 font-bold text-[#14532d] hover:bg-emerald-50 cursor-pointer">
                          <Upload className="h-3.5 w-3.5" />
                          {uploadingId === p.id ? "…" : "Photo"}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) => handlePhotoUpload(p.id, e.target.files?.[0])}
                          />
                        </label>
                        <button type="button" onClick={() => openEdit(p)} className="rounded-lg border border-slate-300 p-1.5 hover:bg-slate-100 cursor-pointer" title="Edit">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => softRemove(p.id)} className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50 cursor-pointer" title="Remove (soft-hide)">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
