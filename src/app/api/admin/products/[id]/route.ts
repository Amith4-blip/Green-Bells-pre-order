import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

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
    const body = await req.json();

    const data: Record<string, unknown> = {};
    if (typeof body.isPaused === "boolean") data.isPaused = body.isPaused;
    if (typeof body.stockQty === "number" && body.stockQty >= 0) {
      data.stockQty = Math.floor(body.stockQty);
    }
    if (typeof body.priceInr === "number" && body.priceInr >= 5) {
      data.priceInr = Math.round(body.priceInr);
    }

    const updated = await prisma.product.update({
      where: { id },
      data,
      include: { category: true, farmProfile: true },
    });

    return NextResponse.json({ product: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update product" },
      { status: 500 }
    );
  }
}
