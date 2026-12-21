import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { validateProductPayload } from "@/lib/validation";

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
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    if (existing.farmProfileId !== user.farmProfile.id) {
      return NextResponse.json(
        { error: "Forbidden: you can only modify your own farm's products." },
        { status: 403 }
      );
    }

    const body = await req.json();

    // Support quick pause toggle without requiring full payload
    if (Object.keys(body).length === 1 && typeof body.isPaused === "boolean") {
      const updated = await prisma.product.update({
        where: { id },
        data: { isPaused: body.isPaused },
        include: { category: true },
      });
      return NextResponse.json({ product: updated });
    }

    const validation = validateProductPayload({
      name: body.name ?? existing.name,
      description: body.description ?? existing.description,
      photoUrl: body.photoUrl ?? existing.photoUrl,
      priceInr: body.priceInr ?? existing.priceInr,
      unit: body.unit ?? existing.unit,
      stockQty: body.stockQty ?? existing.stockQty,
      isPaused: body.isPaused ?? existing.isPaused,
      harvestNote: body.harvestNote ?? existing.harvestNote,
      categoryId: body.categoryId ?? existing.categoryId,
    });

    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const updated = await prisma.product.update({
      where: { id },
      data: validation.data,
      include: { category: true },
    });

    return NextResponse.json({ product: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update product" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    if (user.role !== "FARMER" || !user.farmProfile) {
      return NextResponse.json({ error: "Farmer access only" }, { status: 403 });
    }

    const { id } = await context.params;
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    if (existing.farmProfileId !== user.farmProfile.id) {
      return NextResponse.json(
        { error: "Forbidden: you can only remove your own farm's products." },
        { status: 403 }
      );
    }

    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete product" },
      { status: 500 }
    );
  }
}
