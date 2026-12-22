export function formatInr(paise: number): string {
  const rupees = Number(paise || 0) / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

export function rupeesToPaise(rupees: string | number): number {
  const num = Number(rupees);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
}

export function statusBadgeClass(status: string): string {
  switch (status) {
    case "DELIVERED":
      return "bg-emerald-100 text-emerald-900 border-emerald-200";
    case "OUT_FOR_DELIVERY":
      return "bg-blue-100 text-blue-900 border-blue-200";
    case "PACKED":
      return "bg-indigo-100 text-indigo-900 border-indigo-200";
    case "CONFIRMED":
      return "bg-teal-100 text-teal-900 border-teal-200";
    case "PLACED":
      return "bg-amber-100 text-amber-900 border-amber-200";
    case "DELIVERY_FAILED":
      return "bg-orange-100 text-orange-900 border-orange-200";
    case "CANCELLED":
      return "bg-red-100 text-red-900 border-red-200";
    default:
      return "bg-slate-100 text-slate-800 border-slate-200";
  }
}

export function statusLabel(status: string): string {
  return status.replace(/_/g, " ");
}
