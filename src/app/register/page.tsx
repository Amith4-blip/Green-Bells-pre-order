"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus, AlertCircle } from "lucide-react";
import { useApp } from "@/components/AppProvider";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshUser } = useApp();

  const [role, setRole] = useState<"CUSTOMER" | "FARMER">("CUSTOMER");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [defaultAddress, setDefaultAddress] = useState("");
  const [defaultCity, setDefaultCity] = useState("Bengaluru");
  const [defaultPincode, setDefaultPincode] = useState("560092");
  const [farmName, setFarmName] = useState("");
  const [village, setVillage] = useState("");
  const [distanceKm, setDistanceKm] = useState("30");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register",
          role,
          name,
          email,
          phone,
          password,
          defaultAddress,
          defaultCity,
          defaultPincode,
          farmName,
          village,
          distanceKm: Number(distanceKm),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create account.");
      } else {
        await refreshUser();
        router.push(role === "FARMER" ? "/farmer" : "/");
      }
    } catch {
      setError("Network error while creating account.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1b4332]">
            Create a Green Bells Account
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Register as a customer subscriber or a partner farm grower.
          </p>
        </div>
        <Link
          href="/login"
          className="text-xs font-bold text-[#1b4332] hover:underline"
        >
          Already registered? Sign In →
        </Link>
      </div>

      <form
        onSubmit={handleRegister}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4 text-xs"
      >
        <div className="flex items-center gap-2 text-base font-extrabold text-[#1b4332]">
          <UserPlus className="h-5 w-5" />
          <h2>Account Details</h2>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {(["CUSTOMER", "FARMER"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={`rounded-xl border py-2.5 font-bold ${
                role === r
                  ? "border-[#1b4332] bg-[#1b4332] text-white"
                  : "border-slate-200 text-slate-700"
              }`}
            >
              {r === "CUSTOMER" ? "Customer Account" : "Farmer Partner"}
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="reg-name" className="block font-bold text-slate-700 mb-1">
              Full Name *
            </label>
            <input
              id="reg-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="reg-phone" className="block font-bold text-slate-700 mb-1">
              Phone *
            </label>
            <input
              id="reg-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98450 11223"
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-email" className="block font-bold text-slate-700 mb-1">
            Email Address *
          </label>
          <input
            id="reg-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded-xl border border-slate-300 px-3 py-2"
          />
        </div>

        <div>
          <label htmlFor="reg-pw" className="block font-bold text-slate-700 mb-1">
            Password (min 6 characters) *
          </label>
          <input
            id="reg-pw"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
            className="w-full rounded-xl border border-slate-300 px-3 py-2"
          />
        </div>

        {role === "CUSTOMER" ? (
          <div className="space-y-3 border-t border-slate-100 pt-3">
            <div>
              <label htmlFor="reg-addr" className="block font-bold text-slate-700 mb-1">
                Default Delivery Address (Optional)
              </label>
              <input
                id="reg-addr"
                value={defaultAddress}
                onChange={(e) => setDefaultAddress(e.target.value)}
                placeholder="Flat, Apartment, Street"
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-city" className="block font-bold text-slate-700 mb-1">
                  City
                </label>
                <input
                  id="reg-city"
                  value={defaultCity}
                  onChange={(e) => setDefaultCity(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="reg-pin" className="block font-bold text-slate-700 mb-1">
                  Pincode
                </label>
                <input
                  id="reg-pin"
                  value={defaultPincode}
                  onChange={(e) => setDefaultPincode(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 border-t border-slate-100 pt-3">
            <div>
              <label htmlFor="reg-farm" className="block font-bold text-slate-700 mb-1">
                Farm Name *
              </label>
              <input
                id="reg-farm"
                value={farmName}
                onChange={(e) => setFarmName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-village" className="block font-bold text-slate-700 mb-1">
                  Village / Belt *
                </label>
                <input
                  id="reg-village"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="reg-dist" className="block font-bold text-slate-700 mb-1">
                  Distance (km)
                </label>
                <input
                  id="reg-dist"
                  type="number"
                  min={1}
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-red-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-[#1b4332] py-3 text-sm font-extrabold text-white hover:bg-[#2d6a4f] disabled:opacity-50"
        >
          {submitting ? "Creating Account..." : "Create Account"}
        </button>
      </form>
    </div>
  );
}
