import React, { useCallback, useEffect, useState } from "react";
import { Plus, AlertCircle } from "lucide-react";
import { apiFetch } from "../../lib/api";
import type { Farmer } from "../../types";

export function FarmersPage() {
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [farmName, setFarmName] = useState("");
  const [village, setVillage] = useState("");
  const [phone, setPhone] = useState("+91");
  const [bio, setBio] = useState("");

  const load = useCallback(async () => {
    try {
      setFarmers(await apiFetch<Farmer[]>("/admin/farmers"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load farmers");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/admin/farmers", {
        method: "POST",
        body: JSON.stringify({ name, farmName, village, phone, bio }),
      });
      setShowForm(false);
      setName("");
      setFarmName("");
      setVillage("");
      setPhone("+91");
      setBio("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add farmer");
    }
  }

  async function toggleActive(f: Farmer) {
    await apiFetch(`/admin/farmers/${f.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: !f.is_active }),
    });
    await load();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#14532d]">Partner Farmers</h1>
          <p className="text-xs text-slate-500">Admin-managed farmer profiles displayed on every product page.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#14532d] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add Farmer
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}

      {showForm && (
        <form onSubmit={save} className="rounded-2xl border border-emerald-200 bg-white p-5 grid gap-3 sm:grid-cols-2">
          <input required placeholder="Farmer Name" value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <input required placeholder="Farm / Cluster Name" value={farmName} onChange={(e) => setFarmName(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <input required placeholder="Village" value={village} onChange={(e) => setVillage(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <input required placeholder="Phone (+91...)" value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <textarea placeholder="Short bio / growing practices" value={bio} onChange={(e) => setBio(e.target.value)} className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-xl bg-[#14532d] px-4 py-2 text-xs font-extrabold text-white cursor-pointer">Save Farmer</button>
          </div>
        </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {farmers.map((f) => (
          <div key={f.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 shadow-xs">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-extrabold text-[#14532d]">{f.name}</h2>
                <p className="text-xs font-semibold text-slate-600">{f.farm_name}</p>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${f.is_active ? "bg-emerald-100 text-emerald-900" : "bg-slate-200 text-slate-700"}`}>
                {f.is_active ? "Active" : "Inactive"}
              </span>
            </div>
            <p className="text-xs text-slate-600">{f.village}, {f.state} · {f.phone}</p>
            {f.bio && <p className="text-xs text-slate-500">{f.bio}</p>}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700">{f.product_count} products</span>
              <button type="button" onClick={() => toggleActive(f)} className="font-bold text-[#14532d] hover:underline cursor-pointer">
                {f.is_active ? "Deactivate" : "Reactivate"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
