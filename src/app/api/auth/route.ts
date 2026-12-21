import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  clearSession,
  createSession,
  getCurrentUser,
  hashPassword,
  verifyPassword,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

const DEMO_EMAILS = new Set([
  "customer@greenbellsfarm.com",
  "farmer@greenbellsfarm.com",
  "lakshmi@greenbellsfarm.com",
  "admin@greenbellsfarm.com",
]);

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = String(body.action ?? "login");

    if (action === "logout") {
      await clearSession();
      return NextResponse.json({ ok: true, user: null });
    }

    if (action === "demo") {
      const email = String(body.email ?? "").trim().toLowerCase();
      if (!DEMO_EMAILS.has(email)) {
        return NextResponse.json({ error: "Invalid demo account" }, { status: 400 });
      }
      const user = await prisma.user.findUnique({
        where: { email },
        include: { farmProfile: true },
      });
      if (!user) {
        return NextResponse.json({ error: "Demo account not found" }, { status: 404 });
      }
      await createSession(user.id);
      return NextResponse.json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          defaultAddress: user.defaultAddress,
          defaultCity: user.defaultCity,
          defaultPincode: user.defaultPincode,
          farmProfile: user.farmProfile,
        },
      });
    }

    if (action === "register") {
      const name = String(body.name ?? "").trim();
      const email = String(body.email ?? "").trim().toLowerCase();
      const phone = String(body.phone ?? "").trim();
      const password = String(body.password ?? "");
      const role = body.role === "FARMER" ? "FARMER" : "CUSTOMER";

      if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.length < 8 || password.length < 6) {
        return NextResponse.json(
          { error: "Valid name, email, phone, and password (min 6 chars) are required." },
          { status: 400 }
        );
      }

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return NextResponse.json({ error: "Email is already registered." }, { status: 409 });
      }

      const farmName = String(body.farmName ?? "").trim();
      const village = String(body.village ?? "").trim();
      if (role === "FARMER" && (farmName.length < 2 || village.length < 2)) {
        return NextResponse.json(
          { error: "Farmers must provide a farm name and village/location." },
          { status: 400 }
        );
      }

      const created = await prisma.user.create({
        data: {
          name,
          email,
          phone,
          passwordHash: hashPassword(password),
          role,
          defaultAddress: body.defaultAddress ? String(body.defaultAddress).trim() : null,
          defaultCity: body.defaultCity ? String(body.defaultCity).trim() : "Bengaluru",
          defaultPincode: body.defaultPincode ? String(body.defaultPincode).trim() : null,
          ...(role === "FARMER"
            ? {
                farmProfile: {
                  create: {
                    farmName,
                    farmerName: name,
                    village,
                    district: String(body.district ?? "Bengaluru Rural").trim(),
                    distanceKm: Math.max(1, Number(body.distanceKm ?? 30)),
                    phone,
                  },
                },
              }
            : {}),
        },
        include: { farmProfile: true },
      });

      await createSession(created.id);
      return NextResponse.json(
        {
          user: {
            id: created.id,
            name: created.name,
            email: created.email,
            phone: created.phone,
            role: created.role,
            defaultAddress: created.defaultAddress,
            defaultCity: created.defaultCity,
            defaultPincode: created.defaultPincode,
            farmProfile: created.farmProfile,
          },
        },
        { status: 201 }
      );
    }

    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const user = await prisma.user.findUnique({
      where: { email },
      include: { farmProfile: true },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    await createSession(user.id);
    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        defaultAddress: user.defaultAddress,
        defaultCity: user.defaultCity,
        defaultPincode: user.defaultPincode,
        farmProfile: user.farmProfile,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Authentication error" },
      { status: 500 }
    );
  }
}
