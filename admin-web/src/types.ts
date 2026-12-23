export interface AdminUser {
  id: string;
  role: "ADMIN";
  name: string;
  email: string;
  mfaEnabled?: boolean;
}

export interface AdminOrderItem {
  product_id: string;
  name: string;
  unit: string;
  quantity: number;
  unit_mrp_paise: number;
  offer_percent: number;
  unit_price_paise: number;
  line_total_paise: number;
  farmer_name: string;
}

export interface AdminOrder {
  id: string;
  order_number: string;
  status: string;
  payment_method: "COD" | "ONLINE";
  payment_status: "PENDING" | "PAID" | "FAILED" | "REFUNDED" | "PARTIALLY_REFUNDED";
  is_paid: boolean;
  total_paise: number;
  subtotal_paise: number;
  discount_paise: number;
  delivery_fee_paise: number;
  placed_at: string;
  confirmed_at: string | null;
  packed_at: string | null;
  out_for_delivery_at: string | null;
  delivered_at: string | null;
  slot_snapshot: { slotDate?: string; label?: string };
  delivery_address_snapshot: {
    recipientName?: string;
    recipientPhone?: string;
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  partner_id: string | null;
  partner_name: string | null;
  partner_phone: string | null;
  delivery_id: string | null;
  cash_collected_paise: number | null;
  cash_handed_in_at: string | null;
  items: AdminOrderItem[];
}

export interface Farmer {
  id: string;
  name: string;
  farm_name: string;
  village: string;
  district: string | null;
  state: string;
  phone: string;
  bio: string | null;
  photo_url: string | null;
  is_active: boolean;
  product_count: number;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  unit: string;
  pricePaise: number;
  offerPercent: number;
  effectivePricePaise: number;
  stockQty: number;
  lowStockThreshold: number;
  isActive: boolean;
  deletedAt: string | null;
  category: Category;
  farmer: { id: string; name: string; farmName: string; village: string };
  images: { id: string; s3Key: string; url: string; isPrimary: boolean }[];
}

export interface DeliveryPartner {
  id: string;
  name: string;
  phone: string;
  is_active: boolean;
  unsettled_cash_paise: number;
  active_deliveries: number;
}

export interface PaymentReport {
  breakdown: {
    payment_method: string;
    payment_status: string;
    order_count: number;
    total_paise: number;
  }[];
  unsettledCodPaise: number;
}

export interface OrderIssue {
  id: string;
  order_id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  issue_type: string;
  description: string;
  status: string;
  admin_note: string | null;
  created_at: string;
}
