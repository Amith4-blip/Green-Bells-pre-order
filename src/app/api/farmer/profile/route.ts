import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { validateFarmProfilePayload } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (user.role !== "FARMER") {
    return NextResponse.json({ error: "Farmer access only" }, { status: 403 });
  }
  return NextResponse.json({ farmProfile: user.farmProfile });
}

export async function PUT(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    if (user.role !== "FARMER" || !user.farmProfile) {
      return NextResponse.json({ error: "Farmer profile access denied" }, { status: 403 });
    }

    const body = await req.json();
    const validation = validateFarmProfilePayload(body);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const updated = await prisma.farmProfile.update({
      where: { id: user.farmProfile.id },
      data: validation.data,
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { name: validation.data.farmerName, phone: validation.data.phone },
    });

    return NextResponse.json({ farmProfile: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update farm profile" },
      { status: 500 }
    );
  }
}
