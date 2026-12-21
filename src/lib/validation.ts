import {
  ADMIN_PERMITTED_STATUSES,
  FARMER_PERMITTED_STATUSES,
  type OrderStatusValue,
} from "./constants";

export interface CheckoutPayloadInput {
  customerName?: unknown;
  customerEmail?: unknown;
  customerPhone?: unknown;
  deliveryAddress?: unknown;
  deliveryCity?: unknown;
  deliveryPincode?: unknown;
  deliveryNotes?: unknown;
  paymentMethod?: unknown;
  items?: unknown;
}

export interface ValidatedCheckoutPayload {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryCity: string;
  deliveryPincode: string;
  deliveryNotes: string;
  paymentMethod: "UPI_PREORDER" | "PAY_ON_DELIVERY" | "CARD_TEST";
  items: { productId: string; quantity: number }[];
}

export function validateCheckoutPayload(
  input: CheckoutPayloadInput
): { ok: true; data: ValidatedCheckoutPayload } | { ok: false; error: string } {
  const customerName = String(input.customerName ?? "").trim();
  const customerEmail = String(input.customerEmail ?? "").trim().toLowerCase();
  const customerPhone = String(input.customerPhone ?? "").trim();
  const deliveryAddress = String(input.deliveryAddress ?? "").trim();
  const deliveryCity = String(input.deliveryCity ?? "Bengaluru").trim();
  const deliveryPincode = String(input.deliveryPincode ?? "").trim();
  const deliveryNotes = String(input.deliveryNotes ?? "").trim().slice(0, 300);

  if (customerName.length < 2) {
    return { ok: false, error: "Customer name must be at least 2 characters." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  if (!/^[+\d\s-]{8,16}$/.test(customerPhone)) {
    return { ok: false, error: "Please enter a valid contact phone number." };
  }
  if (deliveryAddress.length < 8) {
    return { ok: false, error: "Please provide a complete delivery street/apartment address." };
  }
  if (deliveryCity.length < 2) {
    return { ok: false, error: "Delivery city is required." };
  }
  if (!/^\d{6}$/.test(deliveryPincode)) {
    return { ok: false, error: "Please enter a valid 6-digit pincode." };
  }

  const rawPayment = String(input.paymentMethod ?? "PAY_ON_DELIVERY");
  const paymentMethod =
    rawPayment === "UPI_PREORDER" || rawPayment === "CARD_TEST" ? rawPayment : "PAY_ON_DELIVERY";

  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { ok: false, error: "Your cart is empty." };
  }

  const merged = new Map<string, number>();
  for (const row of input.items) {
    if (!row || typeof row !== "object") {
      return { ok: false, error: "Invalid cart item format." };
    }
    const productId = String((row as { productId?: unknown }).productId ?? "").trim();
    const qty = Number((row as { quantity?: unknown }).quantity ?? 0);
    if (!productId || !Number.isInteger(qty) || qty < 1 || qty > 50) {
      return { ok: false, error: "Each item quantity must be an integer between 1 and 50." };
    }
    merged.set(productId, (merged.get(productId) ?? 0) + qty);
  }

  return {
    ok: true,
    data: {
      customerName,
      customerEmail,
      customerPhone,
      deliveryAddress,
      deliveryCity,
      deliveryPincode,
      deliveryNotes,
      paymentMethod,
      items: Array.from(merged.entries()).map(([productId, quantity]) => ({
        productId,
        quantity,
      })),
    },
  };
}

export function isValidPhotoUrl(url: string): boolean {
  if (!url) return false;
  return (
    url.startsWith("/images/") ||
    url.startsWith("https://") ||
    url.startsWith("http://")
  );
}

export function validateProductPayload(
  input: Record<string, unknown>
):
  | {
      ok: true;
      data: {
        name: string;
        description: string;
        photoUrl: string;
        priceInr: number;
        unit: string;
        stockQty: number;
        isPaused: boolean;
        harvestNote: string;
        categoryId: string;
      };
    }
  | { ok: false; error: string } {
  const name = String(input.name ?? "").trim();
  const description = String(input.description ?? "").trim();
  const photoUrl = String(input.photoUrl ?? "/images/products/leafy-greens.svg").trim();
  const priceInr = Number(input.priceInr);
  const unit = String(input.unit ?? "").trim();
  const stockQty = Number(input.stockQty ?? 0);
  const isPaused = Boolean(input.isPaused ?? false);
  const harvestNote = String(
    input.harvestNote ?? "Harvested at dawn · Delivered under 12 hours"
  ).trim();
  const categoryId = String(input.categoryId ?? "").trim();

  if (name.length < 2 || name.length > 100) {
    return { ok: false, error: "Product name must be between 2 and 100 characters." };
  }
  if (description.length < 10) {
    return { ok: false, error: "Description must be at least 10 characters." };
  }
  if (!isValidPhotoUrl(photoUrl)) {
    return {
      ok: false,
      error: "Photo URL must start with /images/, https://, or http://.",
    };
  }
  if (!Number.isFinite(priceInr) || priceInr < 5 || priceInr > 100000) {
    return { ok: false, error: "Price must be between ₹5 and ₹1,00,000." };
  }
  if (!unit) {
    return { ok: false, error: "Unit (e.g., 500 g, 1 Liter, 1 Crate) is required." };
  }
  if (!Number.isInteger(stockQty) || stockQty < 0 || stockQty > 10000) {
    return { ok: false, error: "Stock must be a whole number between 0 and 10,000." };
  }
  if (!categoryId) {
    return { ok: false, error: "Category is required." };
  }

  return {
    ok: true,
    data: {
      name,
      description,
      photoUrl,
      priceInr: Math.round(priceInr),
      unit,
      stockQty,
      isPaused,
      harvestNote,
      categoryId,
    },
  };
}

export function validateFarmProfilePayload(
  input: Record<string, unknown>
):
  | {
      ok: true;
      data: {
        farmName: string;
        farmerName: string;
        village: string;
        district: string;
        distanceKm: number;
        bio: string;
        harvestSchedule: string;
        phone: string;
      };
    }
  | { ok: false; error: string } {
  const farmName = String(input.farmName ?? "").trim();
  const farmerName = String(input.farmerName ?? "").trim();
  const village = String(input.village ?? "").trim();
  const district = String(input.district ?? "Bengaluru Rural").trim();
  const distanceKm = Number(input.distanceKm ?? 30);
  const bio = String(input.bio ?? "").trim();
  const harvestSchedule = String(input.harvestSchedule ?? "").trim();
  const phone = String(input.phone ?? "").trim();

  if (farmName.length < 2) return { ok: false, error: "Farm name is required." };
  if (farmerName.length < 2) return { ok: false, error: "Farmer name is required." };
  if (village.length < 2) return { ok: false, error: "Village/cluster is required." };
  if (!Number.isFinite(distanceKm) || distanceKm < 1 || distanceKm > 500) {
    return { ok: false, error: "Distance from Bengaluru must be between 1 and 500 km." };
  }
  if (!/^[+\d\s-]{8,16}$/.test(phone)) {
    return { ok: false, error: "Valid contact phone number is required." };
  }

  return {
    ok: true,
    data: {
      farmName,
      farmerName,
      village,
      district,
      distanceKm: Math.round(distanceKm),
      bio,
      harvestSchedule: harvestSchedule || "Dawn Harvest 5:30 AM · Evening Dispatch",
      phone,
    },
  };
}

export function validateStatusTransition(
  role: string,
  nextStatus: string
): { ok: true; status: OrderStatusValue } | { ok: false; error: string } {
  if (role === "ADMIN") {
    if (ADMIN_PERMITTED_STATUSES.includes(nextStatus as OrderStatusValue)) {
      return { ok: true, status: nextStatus as OrderStatusValue };
    }
    return { ok: false, error: `Invalid order status: ${nextStatus}` };
  }

  if (role === "FARMER") {
    if (FARMER_PERMITTED_STATUSES.includes(nextStatus as OrderStatusValue)) {
      return { ok: true, status: nextStatus as OrderStatusValue };
    }
    return {
      ok: false,
      error: "Farmers may only update status to Confirmed, Harvested & Packed, or Out for Delivery.",
    };
  }

  return { ok: false, error: "Insufficient permissions to update order status." };
}
