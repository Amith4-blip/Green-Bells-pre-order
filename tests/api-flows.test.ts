import { execSync } from "node:child_process";
import { beforeAll, afterAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";

// In-memory cookie jar for mocking next/headers cookies()
const cookieStoreMap = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      cookieStoreMap.has(name) ? { name, value: cookieStoreMap.get(name)! } : undefined,
    set: (name: string, value: string) => {
      cookieStoreMap.set(name, value);
    },
    delete: (name: string) => {
      cookieStoreMap.delete(name);
    },
  }),
}));

import { POST as authPost } from "@/app/api/auth/route";
import { GET as productBySlugGet } from "@/app/api/products/[slug]/route";
import { GET as ordersGet, POST as ordersPost } from "@/app/api/orders/route";
import { POST as farmerProdPost } from "@/app/api/farmer/products/route";
import {
  PATCH as farmerProdPatch,
  DELETE as farmerProdDelete,
} from "@/app/api/farmer/products/[id]/route";
import { GET as farmerOrdersGet } from "@/app/api/farmer/orders/route";
import { PATCH as farmerOrderStatusPatch } from "@/app/api/farmer/orders/[id]/status/route";
import { GET as adminOverviewGet } from "@/app/api/admin/overview/route";
import { PATCH as adminOrderStatusPatch } from "@/app/api/admin/orders/[id]/status/route";

describe("End-to-end API ordering, permissions, and fulfillment flows", () => {
  let categoryFreshId = "";
  let farmAProductId = "";
  let farmBProductId = "";

  beforeAll(async () => {
    execSync("npx.cmd prisma db push --skip-generate --accept-data-loss", {
      stdio: "pipe",
      env: { ...process.env, DATABASE_URL: "file:./test.db" },
    });

    await prisma.orderStatusHistory.deleteMany();
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.product.deleteMany();
    await prisma.category.deleteMany();
    await prisma.session.deleteMany();
    await prisma.farmProfile.deleteMany();
    await prisma.user.deleteMany();

    const pw = hashPassword("testpass123");

    await prisma.user.create({
      data: {
        name: "Test Customer",
        email: "cust@test.local",
        phone: "+91 98450 00001",
        passwordHash: pw,
        role: "CUSTOMER",
      },
    });

    const farmerA = await prisma.user.create({
      data: {
        name: "Farmer A",
        email: "farmera@test.local",
        phone: "+91 98450 00002",
        passwordHash: pw,
        role: "FARMER",
        farmProfile: {
          create: {
            farmName: "Farm A Greens",
            farmerName: "Farmer A",
            village: "Nelamangala",
            phone: "+91 98450 00002",
          },
        },
      },
      include: { farmProfile: true },
    });

    const farmerB = await prisma.user.create({
      data: {
        name: "Farmer B",
        email: "farmerb@test.local",
        phone: "+91 98450 00003",
        passwordHash: pw,
        role: "FARMER",
        farmProfile: {
          create: {
            farmName: "Farm B Dairy",
            farmerName: "Farmer B",
            village: "Doddaballapura",
            phone: "+91 98450 00003",
          },
        },
      },
      include: { farmProfile: true },
    });

    await prisma.user.create({
      data: {
        name: "Test Admin",
        email: "admin@test.local",
        phone: "+91 98450 00004",
        passwordHash: pw,
        role: "ADMIN",
      },
    });

    const cat = await prisma.category.create({
      data: {
        slug: "fresh-greens",
        name: "Fresh Greens",
        description: "Test greens",
        taxRatePct: 0,
      },
    });
    categoryFreshId = cat.id;

    const pA = await prisma.product.create({
      data: {
        slug: "farm-a-spinach",
        name: "Farm A Spinach",
        description: "Fresh morning harvested spinach.",
        photoUrl: "/images/products/leafy-greens.svg",
        priceInr: 70,
        unit: "500 g",
        stockQty: 5,
        categoryId: cat.id,
        farmProfileId: farmerA.farmProfile!.id,
      },
    });
    farmAProductId = pA.id;

    const pB = await prisma.product.create({
      data: {
        slug: "farm-b-milk",
        name: "Farm B Milk",
        description: "Fresh raw A2 milk from Farm B.",
        photoUrl: "/images/products/a2-dairy.svg",
        priceInr: 95,
        unit: "1 L",
        stockQty: 10,
        categoryId: cat.id,
        farmProfileId: farmerB.farmProfile!.id,
      },
    });
    farmBProductId = pB.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function signInAs(email: string) {
    cookieStoreMap.clear();
    const res = await authPost(
      new Request("http://localhost/api/auth", {
        method: "POST",
        body: JSON.stringify({ action: "login", email, password: "testpass123" }),
      })
    );
    expect(res.status).toBe(200);
  }

  it("places an order, decrements stock, enforces stock limits, and protects receipt privacy", async () => {
    await signInAs("cust@test.local");

    const createRes = await ordersPost(
      new Request("http://localhost/api/orders", {
        method: "POST",
        body: JSON.stringify({
          customerName: "Test Customer",
          customerEmail: "cust@test.local",
          customerPhone: "+91 98450 00001",
          deliveryAddress: "Flat 101, Yelahanka",
          deliveryCity: "Bengaluru",
          deliveryPincode: "560064",
          deliveryNotes: "Ring bell",
          items: [{ productId: farmAProductId, quantity: 3 }],
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const createdJson = await createRes.json();
    expect(createdJson.order.orderNumber).toMatch(/^GB-/);
    expect(createdJson.order.subtotalInr).toBe(210);
    expect(createdJson.order.deliveryFeeInr).toBe(39);
    expect(createdJson.order.totalInr).toBe(249);
    // Sheets unconfigured must never block order placement
    expect(createdJson.order.sheetsSyncStatus).toBe("NOT_CONFIGURED");

    const updatedProd = await prisma.product.findUnique({ where: { id: farmAProductId } });
    expect(updatedProd?.stockQty).toBe(2);

    // Ordering more than remaining stock (2) fails cleanly with 409
    const overOrder = await ordersPost(
      new Request("http://localhost/api/orders", {
        method: "POST",
        body: JSON.stringify({
          customerName: "Test Customer",
          customerEmail: "cust@test.local",
          customerPhone: "+91 98450 00001",
          deliveryAddress: "Flat 101, Yelahanka",
          deliveryCity: "Bengaluru",
          deliveryPincode: "560064",
          items: [{ productId: farmAProductId, quantity: 4 }],
        }),
      })
    );
    expect(overOrder.status).toBe(409);

    // Unauthenticated lookup without phone/token returns 403
    cookieStoreMap.clear();
    const unauthLookup = await ordersGet(
      new Request(`http://localhost/api/orders?orderNumber=${createdJson.order.orderNumber}`)
    );
    expect(unauthLookup.status).toBe(403);

    // Lookup with matching receiptToken returns full invoice data
    const tokenLookup = await ordersGet(
      new Request(
        `http://localhost/api/orders?orderNumber=${createdJson.order.orderNumber}&token=${createdJson.order.receiptToken}`
      )
    );
    expect(tokenLookup.status).toBe(200);

    // Product detail endpoint serves active product by slug and 404s unknown slugs
    const prodDetail = await productBySlugGet(
      new Request("http://localhost/api/products/farm-a-spinach"),
      { params: Promise.resolve({ slug: "farm-a-spinach" }) }
    );
    expect(prodDetail.status).toBe(200);
    const missingProd = await productBySlugGet(
      new Request("http://localhost/api/products/does-not-exist"),
      { params: Promise.resolve({ slug: "does-not-exist" }) }
    );
    expect(missingProd.status).toBe(404);
  });

  it("isolates farmer products & orders and logs status history", async () => {
    // Farmer A signs in
    await signInAs("farmera@test.local");

    // Farmer A can create & edit their own product
    const addRes = await farmerProdPost(
      new Request("http://localhost/api/farmer/products", {
        method: "POST",
        body: JSON.stringify({
          name: "Organic Methi",
          description: "Fresh aromatic methi bunches harvested at 5:30 AM.",
          photoUrl: "/images/products/leafy-greens.svg",
          priceInr: 45,
          unit: "250 g",
          stockQty: 15,
          categoryId: categoryFreshId,
        }),
      })
    );
    expect(addRes.status).toBe(201);
    const addedProd = (await addRes.json()).product;

    // Farmer A CANNOT modify or delete Farmer B's product
    const crossEdit = await farmerProdPatch(
      new Request(`http://localhost/api/farmer/products/${farmBProductId}`, {
        method: "PATCH",
        body: JSON.stringify({ isPaused: true }),
      }),
      { params: Promise.resolve({ id: farmBProductId }) }
    );
    expect(crossEdit.status).toBe(403);

    const crossDelete = await farmerProdDelete(
      new Request(`http://localhost/api/farmer/products/${farmBProductId}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: farmBProductId }) }
    );
    expect(crossDelete.status).toBe(403);

    // Farmer A can delete their own newly added product
    const ownDelete = await farmerProdDelete(
      new Request(`http://localhost/api/farmer/products/${addedProd.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: addedProd.id }) }
    );
    expect(ownDelete.status).toBe(200);

    // Farmer A sees orders containing Farm A Spinach
    const fOrdersRes = await farmerOrdersGet();
    expect(fOrdersRes.status).toBe(200);
    const fOrders = (await fOrdersRes.json()).orders;
    expect(fOrders.length).toBeGreaterThanOrEqual(1);
    const targetOrderId = fOrders[0].id;

    // Farmer A can mark HARVESTED_PACKED, cannot mark DELIVERED
    const allowedStatus = await farmerOrderStatusPatch(
      new Request(`http://localhost/api/farmer/orders/${targetOrderId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "HARVESTED_PACKED", note: "Packed in crate" }),
      }),
      { params: Promise.resolve({ id: targetOrderId }) }
    );
    expect(allowedStatus.status).toBe(200);

    const forbiddenStatus = await farmerOrderStatusPatch(
      new Request(`http://localhost/api/farmer/orders/${targetOrderId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "DELIVERED" }),
      }),
      { params: Promise.resolve({ id: targetOrderId }) }
    );
    expect(forbiddenStatus.status).toBe(403);

    // Farmer B should NOT see Farm A's order and CANNOT access admin overview
    await signInAs("farmerb@test.local");
    const farmerBOrders = (await (await farmerOrdersGet()).json()).orders;
    expect(farmerBOrders).toHaveLength(0);

    const forbiddenAdmin = await adminOverviewGet(
      new Request("http://localhost/api/admin/overview")
    );
    expect(forbiddenAdmin.status).toBe(403);

    // Admin signs in, views overview, and transitions order to DELIVERED
    await signInAs("admin@test.local");
    const adminRes = await adminOverviewGet(new Request("http://localhost/api/admin/overview"));
    expect(adminRes.status).toBe(200);
    const adminJson = await adminRes.json();
    expect(adminJson.orders.length).toBeGreaterThanOrEqual(1);

    const deliverRes = await adminOrderStatusPatch(
      new Request(`http://localhost/api/admin/orders/${targetOrderId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "DELIVERED", note: "Handed to customer" }),
      }),
      { params: Promise.resolve({ id: targetOrderId }) }
    );
    expect(deliverRes.status).toBe(200);
    const deliveredOrder = (await deliverRes.json()).order;
    expect(deliveredOrder.status).toBe("DELIVERED");
    expect(deliveredOrder.statusHistory.length).toBeGreaterThanOrEqual(3);
  });
});
