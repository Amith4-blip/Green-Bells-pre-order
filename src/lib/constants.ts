export const ORDER_STATUS_LIST = [
  {
    key: "ORDER_PLACED",
    label: "Order Placed",
    description: "Pre-order received and queued for farm allocation.",
  },
  {
    key: "CONFIRMED",
    label: "Confirmed",
    description: "Farm harvest quantity locked for upcoming harvest slot.",
  },
  {
    key: "HARVESTED_PACKED",
    label: "Harvested & Packed",
    description: "Dawn-harvested, quality checked, and packed in eco-crates.",
  },
  {
    key: "OUT_FOR_DELIVERY",
    label: "Out for Delivery",
    description: "Dispatched via Bengaluru delivery route.",
  },
  {
    key: "DELIVERED",
    label: "Delivered",
    description: "Delivered to customer doorstep.",
  },
  {
    key: "CANCELLED",
    label: "Cancelled",
    description: "Order cancelled prior to fulfillment.",
  },
] as const;

export type OrderStatusValue = (typeof ORDER_STATUS_LIST)[number]["key"];

export const FARMER_PERMITTED_STATUSES: readonly OrderStatusValue[] = [
  "CONFIRMED",
  "HARVESTED_PACKED",
  "OUT_FOR_DELIVERY",
];

export const ADMIN_PERMITTED_STATUSES: readonly OrderStatusValue[] = ORDER_STATUS_LIST.map(
  (s) => s.key
);

export const PRESET_PRODUCT_PHOTOS = [
  { label: "Harvest Crate", url: "/images/products/harvest-box.svg" },
  { label: "Leafy Greens", url: "/images/products/leafy-greens.svg" },
  { label: "Heirloom Tomatoes", url: "/images/products/tomatoes.svg" },
  { label: "Okra & Brinjal", url: "/images/products/okra-brinjal.svg" },
  { label: "Orchard Fruits", url: "/images/products/fruits.svg" },
  { label: "A2 Gir Dairy", url: "/images/products/a2-dairy.svg" },
  { label: "Oils & Honey", url: "/images/products/pantry-oil-honey.svg" },
];

export function getStatusLabel(status: string): string {
  return ORDER_STATUS_LIST.find((s) => s.key === status)?.label ?? status;
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatTimestamp(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "N/A";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
