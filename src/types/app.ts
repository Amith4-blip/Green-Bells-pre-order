export interface FarmSummary {
  id: string;
  farmName: string;
  farmerName: string;
  village: string;
  district: string;
  distanceKm: number;
  harvestSchedule: string;
  isVerified: boolean;
  bio?: string;
  phone?: string;
}

export interface CategoryDTO {
  id: string;
  slug: string;
  name: string;
  description: string;
  taxRatePct: number;
  sortOrder: number;
}

export interface ProductDTO {
  id: string;
  slug: string;
  name: string;
  description: string;
  photoUrl: string;
  priceInr: number;
  unit: string;
  stockQty: number;
  isPaused: boolean;
  harvestNote: string;
  categoryId: string;
  farmProfileId: string;
  category: CategoryDTO;
  farmProfile: FarmSummary;
}

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: "CUSTOMER" | "FARMER" | "ADMIN";
  defaultAddress: string | null;
  defaultCity: string | null;
  defaultPincode: string | null;
  farmProfile: FarmSummary | null;
}

export interface OrderItemDTO {
  id: string;
  productId: string | null;
  farmProfileId: string | null;
  productNameSnapshot: string;
  farmNameSnapshot: string;
  unitSnapshot: string;
  quantity: number;
  unitPriceInr: number;
  taxRatePct: number;
  lineTotalInr: number;
}

export interface OrderStatusHistoryDTO {
  id: string;
  status: string;
  note: string;
  updatedByRole: string;
  updatedByName: string;
  createdAt: string;
}

export interface OrderDTO {
  id: string;
  orderNumber: string;
  receiptToken: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryCity: string;
  deliveryPincode: string;
  deliveryNotes: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotalInr: number;
  deliveryFeeInr: number;
  taxInr: number;
  totalInr: number;
  status: string;
  statusUpdatedAt: string;
  sheetsSyncStatus: "PENDING" | "SYNCED" | "FAILED" | "NOT_CONFIGURED";
  sheetsRowNumber: number | null;
  lastSyncedAt: string | null;
  sheetsLastError: string | null;
  sheetsRetryCount: number;
  createdAt: string;
  items: OrderItemDTO[];
  statusHistory: OrderStatusHistoryDTO[];
}

export interface CartItem {
  product: ProductDTO;
  quantity: number;
}
