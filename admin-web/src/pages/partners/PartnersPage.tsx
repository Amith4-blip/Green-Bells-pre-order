import React, { useCallback, useEffect, useState } from "react";
import { Plus, AlertCircle, Wallet } from "lucide-react";
import { apiFetch } from "../../lib/api";
import { formatInr } from "../../lib/format";
import type { DeliveryPartner } from "../../types";

export function PartnersPage() {
  const [partners, setPartners] = useState<DeliveryPartner[]>([]);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+91");

  const load = useCallback(async () => {
    try {
      setPartners(await apiFetch<DeliveryPartner[]>("/admin/partners"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load partners");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/admin/partners", {
        method: "POST",
        body: JSON.stringify({ name, phone }),
      });
      setShowForm(false);
      setName("");
      setPhone("+91");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add delivery partner");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#14532d]">Delivery Partners &amp; COD Cash</h1>
          <p className="text-xs text-slate-500">Provision partner accounts (phone OTP login) and track unsettled COD cash.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#14532d] px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add Partner
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}

      {showForm && (
        <form onSubmit={save} className="rounded-2xl border border-emerald-200 bg-white p-5 flex flex-wrap gap-3 items-end">
          <label className="flex-1 min-w-[200px] text-xs font-bold space-y-1">
            <span>Full Name</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </label>
          <label className="flex-1 min-w-[200px] text-xs font-bold space-y-1">
            <span>Phone (+91...)</span>
            <input required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
          </label>
          <button type="submit" className="rounded-xl bg-[#14532d] px-4 py-2 text-xs font-extrabold text-white cursor-pointer">
            Create Partner
          </button>
        </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {partners.map((p) => (
          <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs">
            <div className="flex justify-between items-start">
              <div>
                <h2 className="font-extrabold text-[#14532d]">{p.name}</h2>
                <p className="text-xs text-slate-500">{p.phone}</p>
              </div>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-900">
                {p.active_deliveries} active
              </span>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-amber-900">
                <Wallet className="h-4 w-4" /> Unsettled COD Cash
              </span>
              <span className="font-extrabold text-amber-950">{formatInr(p.unsettled_cash_paise)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
