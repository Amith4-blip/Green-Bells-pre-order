import React, { useEffect, useState } from "react";
import { BrowserRouter, NavLink, Navigate, Route, Routes } from "react-router-dom";
import {
  Leaf,
  ClipboardList,
  ShoppingBasket,
  Sprout,
  Truck,
  BarChart3,
  AlertTriangle,
  ShieldCheck,
  LogOut,
} from "lucide-react";
import { clearSession, getStoredUser, getToken } from "./lib/api";
import type { AdminUser } from "./types";
import { LoginPage } from "./pages/login/LoginPage";
import { OrdersPage } from "./pages/orders/OrdersPage";
import { ProductsPage } from "./pages/products/ProductsPage";
import { FarmersPage } from "./pages/farmers/FarmersPage";
import { PartnersPage } from "./pages/partners/PartnersPage";
import { ReportsPage } from "./pages/reports/ReportsPage";
import { IssuesPage } from "./pages/issues/IssuesPage";
import { SecurityPage } from "./pages/security/SecurityPage";

const NAV_ITEMS = [
  { to: "/", label: "Orders", icon: ClipboardList },
  { to: "/products", label: "Products", icon: ShoppingBasket },
  { to: "/farmers", label: "Farmers", icon: Sprout },
  { to: "/partners", label: "Partners & COD", icon: Truck },
  { to: "/reports", label: "Payment Reports", icon: BarChart3 },
  { to: "/issues", label: "Issues", icon: AlertTriangle },
  { to: "/security", label: "2FA & Logs", icon: ShieldCheck },
];

export function App() {
  const [user, setUser] = useState<AdminUser | null>(() =>
    getToken() ? getStoredUser<AdminUser>() : null,
  );

  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener("gb:unauthorized", onUnauthorized);
    return () => window.removeEventListener("gb:unauthorized", onUnauthorized);
  }, []);

  if (!user) {
    return <LoginPage onLoggedIn={setUser} />;
  }

  function logout() {
    clearSession();
    setUser(null);
  }

  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col md:flex-row">
        <aside className="md:w-64 shrink-0 bg-[#14532d] text-emerald-50 flex flex-col">
          <div className="p-5 flex items-center gap-2.5 border-b border-white/10">
            <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center">
              <Leaf className="h-5 w-5 text-emerald-200" />
            </div>
            <div>
              <div className="font-extrabold tracking-tight text-white leading-tight">GREEN BELLS</div>
              <div className="text-[11px] text-emerald-200">Admin Panel</div>
            </div>
          </div>

          <nav className="p-3 flex md:flex-col gap-1 overflow-x-auto flex-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  className={({ isActive }) =>
                    `shrink-0 flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                      isActive ? "bg-white text-[#14532d]" : "text-emerald-100 hover:bg-white/10"
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="p-4 border-t border-white/10 hidden md:flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <div className="font-bold text-white truncate">{user.name}</div>
              <div className="text-[11px] text-emerald-200 truncate">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              className="rounded-lg p-2 hover:bg-white/10 text-emerald-100 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </aside>

        <main className="flex-1 p-5 md:p-8 max-w-7xl mx-auto w-full">
          <Routes>
            <Route path="/" element={<OrdersPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/farmers" element={<FarmersPage />} />
            <Route path="/partners" element={<PartnersPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/issues" element={<IssuesPage />} />
            <Route path="/security" element={<SecurityPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
