import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (user.role !== "FARMER" || !user.farmProfile) {
    return NextResponse.json({ error: "Farmer access only" }, { status: 403 });
  }

  const farmId = user.farmProfile.id;

  const orders = await prisma.order.findMany({
    where: {
      items: {
        some: { farmProfileId: farmId },
      },
    },
    include: {
      items: {
        where: { farmProfileId: farmId },
      },
      statusHistory: { orderBy: { createdAt: "desc" } },
    },
    orderBy: { createdAt: "desc" },
  });

  // Protect full customer contact details and street address from farmer view; expose only city/pincode & delivery notes needed for harvest fulfillment
  const scopedOrders = orders.map((order) => ({
    id: order.id,
    orderNumber: order.orderNumber,
    customerFirstName: order.customerName.split(" ")[0] || "Customer",
    deliveryCity: order.deliveryCity,
    deliveryPincode: order.deliveryPincode,
    deliveryNotes: order.deliveryNotes,
    status: order.status,
    statusUpdatedAt: order.statusUpdatedAt,
    createdAt: order.createdAt,
    items: order.items,
    farmerSubtotalInr: order.items.reduce((sum, item) => sum + item.lineTotalInr, 0),
    statusHistory: order.statusHistory,
  }));

  return NextResponse.json({ orders: scopedOrders });
}
