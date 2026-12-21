import type { OrderDTO, ProductDTO } from "./app";

export interface AdminOverviewData {
  stats: {
    totalOrders: number;
    totalRevenueInr: number;
    totalProducts: number;
    activeProducts: number;
    totalFarmers: number;
    totalCustomers: number;
    syncedCount: number;
    failedCount: number;
    pendingCount: number;
    lastSuccessfulSyncAt: string | null;
  };
  orders: OrderDTO[];
  products: ProductDTO[];
  farmers: {
    id: string;
    farmName: string;
    farmerName: string;
    village: string;
    distanceKm: number;
    phone: string;
    isVerified: boolean;
    user: { email: string };
    _count: { products: number };
  }[];
  customers: {
    id: string;
    name: string;
    email: string;
    phone: string;
    defaultCity: string | null;
    defaultAddress: string | null;
    _count: { orders: number };
  }[];
  sheetsConfig: {
    configured: boolean;
    spreadsheetIdMasked: string | null;
    sheetName: string;
    clientEmailMasked: string | null;
    missingEnvVars: string[];
    headers: string[];
  };
}
