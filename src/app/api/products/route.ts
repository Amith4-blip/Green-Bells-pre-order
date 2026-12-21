import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const categorySlug = searchParams.get("category")?.trim() || "";
    const query = searchParams.get("q")?.trim().toLowerCase() || "";

    const [categories, rawProducts] = await Promise.all([
      prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.product.findMany({
        where: {
          isPaused: false,
          ...(categorySlug && categorySlug !== "all"
            ? { category: { slug: categorySlug } }
            : {}),
        },
        include: {
          category: true,
          farmProfile: {
            select: {
              id: true,
              farmName: true,
              farmerName: true,
              village: true,
              district: true,
              distanceKm: true,
              harvestSchedule: true,
              isVerified: true,
            },
          },
        },
        orderBy: [{ stockQty: "desc" }, { name: "asc" }],
      }),
    ]);

    const products = query
      ? rawProducts.filter(
          (p) =>
            p.name.toLowerCase().includes(query) ||
            p.description.toLowerCase().includes(query) ||
            p.farmProfile.farmName.toLowerCase().includes(query) ||
            p.farmProfile.village.toLowerCase().includes(query)
        )
      : rawProducts;

    return NextResponse.json({ categories, products });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load catalog" },
      { status: 500 }
    );
  }
}
