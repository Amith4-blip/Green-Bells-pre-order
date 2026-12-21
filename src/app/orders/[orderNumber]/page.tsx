"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, AlertCircle } from "lucide-react";
import { OrderTrackingCard } from "@/components/OrderTrackingCard";
import type { OrderDTO } from "@/types/app";

export default function SingleOrderTrackingPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = use(params);
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const phone = searchParams.get("phone");

  const [order, setOrder] = useState<OrderDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const qs = new URLSearchParams({ orderNumber });
        if (token) qs.set("token", token);
        if (phone) qs.set("phone", phone);
        const res = await fetch(`/api/orders?${qs.toString()}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Unable to load order.");
        } else {
          setOrder(data.order);
        }
      } catch {
        setError("Network error while fetching order.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [orderNumber, phone, token]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-5">
      <Link
        href="/orders"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1b4332] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Order Lookup
      </Link>

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900"
        >
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : order ? (
        <OrderTrackingCard order={order} receiptToken={token} phoneParam={phone} />
      ) : null}
    </div>
  );
}
