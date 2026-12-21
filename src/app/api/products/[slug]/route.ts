import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const product = await prisma.product.findUnique({
      where: { slug },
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
            bio: true,
            harvestSchedule: true,
            isVerified: true,
          },
        },
      },
    });

    if (!product || product.isPaused) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    return NextResponse.json({ product });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load product" },
      { status: 500 }
    );
  }
}
