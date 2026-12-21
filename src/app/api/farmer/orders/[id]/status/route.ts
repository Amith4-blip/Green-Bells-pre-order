import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { validateStatusTransition } from "@/lib/validation";
import { syncOrderByIdNonBlocking } from "@/lib/google-sheets";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    if (user.role !== "FARMER" || !user.farmProfile) {
      return NextResponse.json({ error: "Farmer access only" }, { status: 403 });
    }

    const { id } = await context.params;
    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const ownsItem = order.items.some((i) => i.farmProfileId === user.farmProfile!.id);
    if (!ownsItem) {
      return NextResponse.json(
        { error: "Forbidden: this order does not contain your farm's products." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const check = validateStatusTransition("FARMER", String(body.status ?? ""));
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 403 });
    }

    const note = String(body.note ?? "").trim() || `Updated by ${user.farmProfile.farmName}`;
    const now = new Date();

    await prisma.order.update({
      where: { id: order.id },
      data: {
        status: check.status,
        statusUpdatedAt: now,
        statusHistory: {
          create: {
            status: check.status,
            note,
            updatedByRole: "FARMER",
            updatedByName: user.farmProfile.farmerName,
          },
        },
      },
    });

    const syncResult = await syncOrderByIdNonBlocking(order.id);
    const updated = await prisma.order.findUnique({
      where: { id: order.id },
      include: {
        items: { where: { farmProfileId: user.farmProfile.id } },
        statusHistory: { orderBy: { createdAt: "desc" } },
      },
    });

    return NextResponse.json({ order: updated, sheetsSync: syncResult });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update fulfillment status" },
      { status: 500 }
    );
  }
}
