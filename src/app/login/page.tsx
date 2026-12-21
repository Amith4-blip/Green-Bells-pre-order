"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserCheck, Sprout, Shield, ShoppingBag, AlertCircle } from "lucide-react";
import { useApp } from "@/components/AppProvider";

const DEMO_ACCOUNTS = [
  {
    email: "customer@greenbellsfarm.com",
    roleLabel: "Customer Account",
    desc: "Ananya Sharma · Saved Sahakar Nagar address",
    path: "/",
    icon: ShoppingBag,
    style: "bg-emerald-50 border-emerald-200 text-emerald-950",
  },
  {
    email: "farmer@greenbellsfarm.com",
    roleLabel: "Farmer Portal (Nelamangala)",
    desc: "Ramesh Gowda · Nelamangala Bio-Cluster",
    path: "/farmer",
    icon: Sprout,
    style: "bg-lime-50 border-lime-200 text-lime-950",
  },
  {
    email: "lakshmi@greenbellsfarm.com",
    roleLabel: "Farmer Portal (Doddaballapura)",
    desc: "Lakshmi Narayana · Heirloom & A2 Dairy",
    path: "/farmer",
    icon: Sprout,
    style: "bg-teal-50 border-teal-200 text-teal-950",
  },
  {
    email: "admin@greenbellsfarm.com",
    roleLabel: "Admin Operations & Sheets",
    desc: "Amith M · Orders, Farmers, Google Sheets Sync",
    path: "/admin",
    icon: Shield,
    style: "bg-amber-50 border-amber-200 text-amber-950",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { user, demoLogin, refreshUser, logout } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid email or password.");
      } else {
        await refreshUser();
        if (data.user?.role === "FARMER") router.push("/farmer");
        else if (data.user?.role === "ADMIN") router.push("/admin");
        else router.push("/");
      }
    } catch {
      setError("Network error while signing in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1b4332]">
            Sign In to Green Bells
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Access your customer orders, farmer product portal, or admin operations workspace.
          </p>
        </div>
        <Link
          href="/register"
          className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-bold text-[#1b4332] hover:bg-emerald-100"
        >
          New User? Create Account →
        </Link>
      </div>

      {user && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950">
          <div>
            Signed in as <strong>{user.name}</strong> ({user.email}) · Role:{" "}
            <strong className="uppercase">{user.role}</strong>
          </div>
          <button
            type="button"
            onClick={logout}
            className="rounded-xl border border-emerald-300 bg-white px-3 py-1.5 font-bold text-[#1b4332] hover:bg-emerald-100"
          >
            Sign Out
          </button>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {/* Email & Password Form */}
        <form
          onSubmit={handleLogin}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4 text-xs"
        >
          <div className="flex items-center gap-2 text-base font-extrabold text-[#1b4332]">
            <UserCheck className="h-5 w-5" />
            <h2>Sign In with Credentials</h2>
          </div>

          <div>
            <label htmlFor="login-email" className="block font-bold text-slate-700 mb-1">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="name@example.com"
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block font-bold text-slate-700 mb-1">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5"
            />
          </div>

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
            {submitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        {/* Demo Accounts Switcher */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-3">
          <h2 className="text-base font-extrabold text-[#1b4332]">Quick Role Switch (Demo)</h2>
          <p className="text-xs text-slate-600">
            Select a seeded account (manual password:{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5">greenbells123</code>):
          </p>
          <div className="space-y-2.5">
            {DEMO_ACCOUNTS.map((acc) => {
              const Icon = acc.icon;
              return (
                <button
                  key={acc.email}
                  type="button"
                  onClick={async () => {
                    const signed = await demoLogin(acc.email);
                    if (signed) router.push(acc.path);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition hover:shadow-sm ${acc.style}`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold">{acc.roleLabel}</div>
                    <div className="text-xs opacity-80 truncate">{acc.desc}</div>
                  </div>
                  <span className="text-xs font-bold">Sign in →</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
