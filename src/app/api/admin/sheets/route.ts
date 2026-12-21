import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  ensureSheetHeaders,
  getGoogleSheetsConfigStatus,
  syncOrderByIdNonBlocking,
} from "@/lib/google-sheets";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Administrator access required" }, { status: 403 });
  }

  return NextResponse.json({ sheetsConfig: getGoogleSheetsConfigStatus() });
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    if (user.role !== "ADMIN") {
      return NextResponse.json({ error: "Administrator access required" }, { status: 403 });
    }

    const body = await req.json();
    const action = String(body.action ?? "sync_pending");

    if (action === "init_headers") {
      const result = await ensureSheetHeaders();
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    if (action === "sync_order") {
      const orderId = String(body.orderId ?? "");
      if (!orderId) {
        return NextResponse.json({ error: "orderId is required" }, { status: 400 });
      }
      const result = await syncOrderByIdNonBlocking(orderId);
      return NextResponse.json({ result });
    }

    if (action === "sync_pending") {
      const forceAll = Boolean(body.forceAll);
      const targets = await prisma.order.findMany({
        where: forceAll
          ? {}
          : {
              sheetsSyncStatus: { in: ["PENDING", "FAILED", "NOT_CONFIGURED"] },
            },
        orderBy: { createdAt: "asc" },
      });

      let synced = 0;
      let failed = 0;
      let lastError: string | null = null;

      for (const ord of targets) {
        const res = await syncOrderByIdNonBlocking(ord.id);
        if (res.status === "SYNCED") {
          synced += 1;
        } else {
          failed += 1;
          lastError = res.error;
        }
      }

      return NextResponse.json({
        attempted: targets.length,
        synced,
        failed,
        lastError,
      });
    }

    return NextResponse.json({ error: "Unsupported Google Sheets action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Google Sheets operation failed" },
      { status: 500 }
    );
  }
}
