"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { calculateOrderPricing, type OrderPricingBreakdown } from "@/lib/pricing";
import type { CartItem, ProductDTO, UserDTO } from "@/types/app";

interface AppContextValue {
  user: UserDTO | null;
  authLoading: boolean;
  refreshUser: () => Promise<void>;
  demoLogin: (email: string) => Promise<UserDTO | null>;
  logout: () => Promise<void>;
  cart: CartItem[];
  addToCart: (product: ProductDTO, quantity?: number) => void;
  setCartItemQty: (productId: string, quantity: number) => void;
  clearCart: () => void;
  cartCount: number;
  pricing: OrderPricingBreakdown;
}

const AppContext = createContext<AppContextValue | null>(null);
const CART_KEY = "green_bells_store_cart_v1";

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CART_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  const refreshUser = useCallback(async () => {
    setAuthLoading(true);
    try {
      const res = await fetch("/api/auth", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const demoLogin = useCallback(async (email: string): Promise<UserDTO | null> => {
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "demo", email }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    setUser(data.user ?? null);
    return data.user ?? null;
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    setUser(null);
  }, []);

  const addToCart = useCallback((product: ProductDTO, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        const nextQty = Math.min(product.stockQty, existing.quantity + quantity);
        return prev.map((i) => (i.product.id === product.id ? { ...i, quantity: nextQty } : i));
      }
      const safeQty = Math.min(product.stockQty, Math.max(1, quantity));
      if (safeQty <= 0) return prev;
      return [...prev, { product, quantity: safeQty }];
    });
  }, []);

  const setCartItemQty = useCallback((productId: string, quantity: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const clamped = Math.min(item.product.stockQty, quantity);
          return { ...item, quantity: clamped };
        })
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const pricing = useMemo(
    () =>
      calculateOrderPricing(
        cart.map((item) => ({
          unitPriceInr: item.product.priceInr,
          quantity: item.quantity,
          taxRatePct: item.product.category?.taxRatePct ?? 0,
        }))
      ),
    [cart]
  );

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        refreshUser,
        demoLogin,
        logout,
        cart,
        addToCart,
        setCartItemQty,
        clearCart,
        cartCount,
        pricing,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
