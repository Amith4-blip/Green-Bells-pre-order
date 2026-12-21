import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getGoogleSheetsConfigStatus } from "@/lib/google-sheets";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Administrator access required" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q")?.trim().toLowerCase() || "";
  const statusFilter = searchParams.get("status")?.trim() || "";
  const syncFilter = searchParams.get("sync")?.trim() || "";

  const [allOrders, products, farmers, customers, categories] = await Promise.all([
    prisma.order.findMany({
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.findMany({
      include: { category: true, farmProfile: true },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.farmProfile.findMany({
      include: {
        user: { select: { id: true, email: true, phone: true, name: true } },
        _count: { select: { products: true } },
      },
      orderBy: { farmName: "asc" },
    }),
    prisma.user.findMany({
      where: { role: "CUSTOMER" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        defaultAddress: true,
        defaultCity: true,
        defaultPincode: true,
        createdAt: true,
        _count: { select: { orders: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  const filteredOrders = allOrders.filter((o) => {
    if (statusFilter && statusFilter !== "ALL" && o.status !== statusFilter) return false;
    if (syncFilter && syncFilter !== "ALL" && o.sheetsSyncStatus !== syncFilter) return false;
    if (query) {
      const hay = [
        o.orderNumber,
        o.customerName,
        o.customerEmail,
        o.customerPhone,
        o.deliveryCity,
        ...o.items.map((i) => i.productNameSnapshot),
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const lastSyncedOrder = allOrders
    .filter((o) => o.lastSyncedAt)
    .sort(
      (a, b) =>
        new Date(b.lastSyncedAt!).getTime() - new Date(a.lastSyncedAt!).getTime()
    )[0];

  const sheetsConfig = getGoogleSheetsConfigStatus();

  return NextResponse.json({
    stats: {
      totalOrders: allOrders.length,
      totalRevenueInr: allOrders
        .filter((o) => o.status !== "CANCELLED")
        .reduce((sum, o) => sum + o.totalInr, 0),
      totalProducts: products.length,
      activeProducts: products.filter((p) => !p.isPaused && p.stockQty > 0).length,
      totalFarmers: farmers.length,
      totalCustomers: customers.length,
      syncedCount: allOrders.filter((o) => o.sheetsSyncStatus === "SYNCED").length,
      failedCount: allOrders.filter((o) => o.sheetsSyncStatus === "FAILED").length,
      pendingCount: allOrders.filter(
        (o) => o.sheetsSyncStatus === "PENDING" || o.sheetsSyncStatus === "NOT_CONFIGURED"
      ).length,
      lastSuccessfulSyncAt: lastSyncedOrder?.lastSyncedAt ?? null,
    },
    orders: filteredOrders,
    products,
    farmers,
    customers,
    categories,
    sheetsConfig,
  });
}
