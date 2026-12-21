"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function FarmerProfilePage() {
  const { refreshUser } = useApp();

  const [farmName, setFarmName] = useState("");
  const [farmerName, setFarmerName] = useState("");
  const [village, setVillage] = useState("");
  const [district, setDistrict] = useState("");
  const [distanceKm, setDistanceKm] = useState("30");
  const [phone, setPhone] = useState("");
  const [harvestSchedule, setHarvestSchedule] = useState("");
  const [bio, setBio] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/farmer/profile", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          const fp = data.farmProfile;
          if (fp) {
            setFarmName(fp.farmName ?? "");
            setFarmerName(fp.farmerName ?? "");
            setVillage(fp.village ?? "");
            setDistrict(fp.district ?? "");
            setDistanceKm(String(fp.distanceKm ?? 30));
            setPhone(fp.phone ?? "");
            setHarvestSchedule(fp.harvestSchedule ?? "");
            setBio(fp.bio ?? "");
          }
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/farmer/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          farmName,
          farmerName,
          village,
          district,
          distanceKm: Number(distanceKm),
          phone,
          harvestSchedule,
          bio,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Could not update profile." });
      } else {
        setFeedback({ type: "ok", text: "Farm profile updated successfully." });
        await refreshUser();
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />;
  }

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-xl font-extrabold text-slate-900">
        Farm Profile &amp; Harvest Schedule
      </h1>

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

      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-xs space-y-4 text-xs"
      >
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="prof-farm" className="block font-bold text-slate-700 mb-1">
              Farm Name *
            </label>
            <input
              id="prof-farm"
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="prof-farmer" className="block font-bold text-slate-700 mb-1">
              Farmer Name *
            </label>
            <input
              id="prof-farmer"
              value={farmerName}
              onChange={(e) => setFarmerName(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="prof-village" className="block font-bold text-slate-700 mb-1">
              Village / Cluster *
            </label>
            <input
              id="prof-village"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="prof-district" className="block font-bold text-slate-700 mb-1">
              District
            </label>
            <input
              id="prof-district"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="prof-dist" className="block font-bold text-slate-700 mb-1">
              Distance from Bengaluru (km) *
            </label>
            <input
              id="prof-dist"
              type="number"
              min={1}
              value={distanceKm}
              onChange={(e) => setDistanceKm(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block font-bold text-slate-700 mb-1">
              Phone *
            </label>
            <input
              id="prof-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prof-sched" className="block font-bold text-slate-700 mb-1">
            Harvest &amp; Dispatch Schedule
          </label>
          <input
            id="prof-sched"
            value={harvestSchedule}
            onChange={(e) => setHarvestSchedule(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2"
          />
        </div>

        <div>
          <label htmlFor="prof-bio" className="block font-bold text-slate-700 mb-1">
            Farming Practices Bio
          </label>
          <textarea
            id="prof-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-[#1b4332] px-5 py-3 text-xs font-extrabold text-white hover:bg-[#2d6a4f] disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Farm Profile"}
        </button>
      </form>
    </div>
  );
}
