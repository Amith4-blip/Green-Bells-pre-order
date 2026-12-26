import React, { useState } from "react";
import { Leaf, ShieldCheck, AlertCircle } from "lucide-react";
import { apiFetch, setSession } from "../../lib/api";
import type { AdminUser } from "../../types";

interface LoginResponse {
  mfaRequired: boolean;
  mfaSetupRecommended?: boolean;
  accessToken: string | null;
  user?: AdminUser;
}

export function LoginPage({ onLoggedIn }: { onLoggedIn: (user: AdminUser) => void }) {
  const [email, setEmail] = useState("admin@greenbells.in");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [mfaStep, setMfaStep] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch<LoginResponse>("/auth/admin/login", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          password,
          ...(mfaStep ? { totpCode: totpCode.trim() } : {}),
        }),
      });
      if (res.mfaRequired) {
        setMfaStep(true);
        return;
      }
      if (res.accessToken && res.user) {
        setSession(res.accessToken, res.user);
        onLoggedIn(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0f3d21] via-[#14532d] to-[#166534] p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-emerald-100 text-[#14532d] flex items-center justify-center">
            <Leaf className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-[#14532d]">Green Bells Admin</h1>
            <p className="text-xs font-medium text-slate-500">Secure operations panel · 2FA protected</p>
          </div>
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!mfaStep ? (
            <>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-700">Admin Email</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-700">Password</span>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                />
              </label>
            </>
          ) : (
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-700" />
                6-digit Authenticator Code (2FA)
              </span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                autoFocus
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-center text-lg font-extrabold tracking-[0.4em] focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200"
              />
            </label>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#14532d] py-3 text-sm font-extrabold text-white hover:bg-[#166534] disabled:opacity-60 transition cursor-pointer"
          >
            {loading ? "Verifying..." : mfaStep ? "Verify 2FA & Sign In" : "Sign In"}
          </button>

          {mfaStep && (
            <button
              type="button"
              onClick={() => {
                setMfaStep(false);
                setTotpCode("");
              }}
              className="w-full text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Back to email & password
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
