import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { validateProductPayload } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (user.role !== "FARMER" || !user.farmProfile) {
    return NextResponse.json({ error: "Farmer access only" }, { status: 403 });
  }

  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      where: { farmProfileId: user.farmProfile.id },
      include: { category: true },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  return NextResponse.json({ products, categories });
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    if (user.role !== "FARMER" || !user.farmProfile) {
      return NextResponse.json({ error: "Farmer access only" }, { status: 403 });
    }

    const body = await req.json();
    const validation = validateProductPayload(body);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const category = await prisma.category.findUnique({
      where: { id: validation.data.categoryId },
    });
    if (!category) {
      return NextResponse.json({ error: "Invalid category selected." }, { status: 400 });
    }

    const slug = `${validation.data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")}-${Date.now().toString().slice(-4)}`;

    const created = await prisma.product.create({
      data: {
        ...validation.data,
        slug,
        farmProfileId: user.farmProfile.id,
      },
      include: { category: true },
    });

    return NextResponse.json({ product: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create product" },
      { status: 500 }
    );
  }
}
