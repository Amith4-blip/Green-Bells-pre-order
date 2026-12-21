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
    if (user.role !== "ADMIN") {
      return NextResponse.json({ error: "Administrator access required" }, { status: 403 });
    }

    const { id } = await context.params;
    const existing = await prisma.order.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const body = await req.json();
    const check = validateStatusTransition("ADMIN", String(body.status ?? ""));
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const note = String(body.note ?? "").trim() || `Status updated by Admin (${user.name})`;
    const now = new Date();

    await prisma.order.update({
      where: { id },
      data: {
        status: check.status,
        statusUpdatedAt: now,
        statusHistory: {
          create: {
            status: check.status,
            note,
            updatedByRole: "ADMIN",
            updatedByName: user.name,
          },
        },
      },
    });

    const syncResult = await syncOrderByIdNonBlocking(id);
    const updated = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: "desc" } },
      },
    });

    return NextResponse.json({ order: updated, sheetsSync: syncResult });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update order status" },
      { status: 500 }
    );
  }
}
