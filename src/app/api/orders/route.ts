import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canCustomerOrTokenViewOrder, getCurrentUser } from "@/lib/auth";
import { calculateOrderPricing, generateOrderNumber } from "@/lib/pricing";
import { validateCheckoutPayload } from "@/lib/validation";
import { syncOrderByIdNonBlocking } from "@/lib/google-sheets";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const orderNumber = searchParams.get("orderNumber")?.trim();
    const token = searchParams.get("token")?.trim();
    const phone = searchParams.get("phone")?.trim();
    const user = await getCurrentUser();

    if (orderNumber) {
      const order = await prisma.order.findUnique({
        where: { orderNumber },
        include: {
          items: true,
          statusHistory: { orderBy: { createdAt: "desc" } },
        },
      });

      if (!order) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }

      const allowed = canCustomerOrTokenViewOrder({
        user,
        orderUserId: order.userId,
        orderReceiptToken: order.receiptToken,
        orderCustomerPhone: order.customerPhone,
        providedToken: token,
        providedPhone: phone,
      });

      if (!allowed) {
        return NextResponse.json(
          {
            error:
              "Verification required: sign in as the order owner or enter the phone number used on this order.",
          },
          { status: 403 }
        );
      }

      return NextResponse.json({ order });
    }

    if (!user) {
      return NextResponse.json(
        { error: "Sign in to view your order history, or look up an order by number & phone." },
        { status: 401 }
      );
    }

    const orders = await prisma.order.findMany({
      where: user.role === "ADMIN" ? {} : { userId: user.id },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({ orders });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load orders" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const validation = validateCheckoutPayload(body);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const payload = validation.data;
    const user = await getCurrentUser();
    const saveAddress = Boolean(body.saveAddress);

    const productIds = payload.items.map((i) => i.productId);
    const dbProducts = await prisma.product.findMany({
      where: { id: { in: productIds } },
      include: { category: true, farmProfile: true },
    });

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    const pricedLines: { unitPriceInr: number; quantity: number; taxRatePct: number }[] = [];
    const orderItemsData: {
      productId: string;
      farmProfileId: string;
      productNameSnapshot: string;
      farmNameSnapshot: string;
      unitSnapshot: string;
      quantity: number;
      unitPriceInr: number;
      taxRatePct: number;
      lineTotalInr: number;
    }[] = [];

    for (const item of payload.items) {
      const prod = productMap.get(item.productId);
      if (!prod) {
        return NextResponse.json(
          { error: `One of the items in your cart is no longer available.` },
          { status: 404 }
        );
      }
      if (prod.isPaused) {
        return NextResponse.json(
          { error: `${prod.name} is currently paused by the farm.` },
          { status: 409 }
        );
      }
      if (prod.stockQty < item.quantity) {
        return NextResponse.json(
          {
            error: `Only ${prod.stockQty} units of ${prod.name} are available right now.`,
          },
          { status: 409 }
        );
      }

      const lineTotalInr = prod.priceInr * item.quantity;
      pricedLines.push({
        unitPriceInr: prod.priceInr,
        quantity: item.quantity,
        taxRatePct: prod.category.taxRatePct,
      });
      orderItemsData.push({
        productId: prod.id,
        farmProfileId: prod.farmProfileId,
        productNameSnapshot: prod.name,
        farmNameSnapshot: prod.farmProfile.farmName,
        unitSnapshot: prod.unit,
        quantity: item.quantity,
        unitPriceInr: prod.priceInr,
        taxRatePct: prod.category.taxRatePct,
        lineTotalInr,
      });
    }

    const pricing = calculateOrderPricing(pricedLines);
    const orderNumber = generateOrderNumber();
    const receiptToken = crypto.randomBytes(16).toString("hex");
    const paymentStatus =
      payload.paymentMethod === "PAY_ON_DELIVERY" ? "PREORDER_CONFIRMED" : "PAID_TEST";

    const createdOrder = await prisma.$transaction(async (tx) => {
      // Atomic stock decrement with guard
      for (const item of payload.items) {
        const updatedCount = await tx.product.updateMany({
          where: {
            id: item.productId,
            isPaused: false,
            stockQty: { gte: item.quantity },
          },
          data: { stockQty: { decrement: item.quantity } },
        });
        if (updatedCount.count === 0) {
          throw new Error("STOCK_CONFLICT");
        }
      }

      if (user && saveAddress) {
        await tx.user.update({
          where: { id: user.id },
          data: {
            defaultAddress: payload.deliveryAddress,
            defaultCity: payload.deliveryCity,
            defaultPincode: payload.deliveryPincode,
          },
        });
      }

      return tx.order.create({
        data: {
          orderNumber,
          receiptToken,
          userId: user?.id ?? null,
          customerName: payload.customerName,
          customerEmail: payload.customerEmail,
          customerPhone: payload.customerPhone,
          deliveryAddress: payload.deliveryAddress,
          deliveryCity: payload.deliveryCity,
          deliveryPincode: payload.deliveryPincode,
          deliveryNotes: payload.deliveryNotes,
          paymentMethod: payload.paymentMethod,
          paymentStatus,
          subtotalInr: pricing.subtotalInr,
          deliveryFeeInr: pricing.deliveryFeeInr,
          taxInr: pricing.taxInr,
          totalInr: pricing.totalInr,
          status: "ORDER_PLACED",
          sheetsSyncStatus: "PENDING",
          items: { create: orderItemsData },
          statusHistory: {
            create: {
              status: "ORDER_PLACED",
              note: "Pre-order placed by customer",
              updatedByRole: user?.role ?? "CUSTOMER",
              updatedByName: payload.customerName,
            },
          },
        },
        include: {
          items: true,
          statusHistory: { orderBy: { createdAt: "desc" } },
        },
      });
    });

    // Non-blocking resilient Google Sheets sync
    const syncResult = await syncOrderByIdNonBlocking(createdOrder.id);

    const refreshed = await prisma.order.findUnique({
      where: { id: createdOrder.id },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: "desc" } },
      },
    });

    return NextResponse.json(
      {
        order: refreshed ?? createdOrder,
        sheetsSync: syncResult,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof Error && err.message === "STOCK_CONFLICT") {
      return NextResponse.json(
        { error: "Inventory changed during checkout. Please review cart quantities." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Order placement failed" },
      { status: 500 }
    );
  }
}
