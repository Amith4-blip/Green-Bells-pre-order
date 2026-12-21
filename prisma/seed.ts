import { PrismaClient } from "@prisma/client";
import crypto from "node:crypto";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

async function main() {
  console.log("Seeding Green Bells SQLite database...");

  await prisma.orderStatusHistory.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.session.deleteMany();
  await prisma.farmProfile.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = hashPassword("greenbells123");

  // 1. Users across CUSTOMER, FARMER, ADMIN
  const customerUser = await prisma.user.create({
    data: {
      name: "Ananya Sharma",
      email: "customer@greenbellsfarm.com",
      phone: "+91 98450 11223",
      passwordHash,
      role: "CUSTOMER",
      defaultAddress: "Flat T4-902, L&T Raintree Boulevard, Sahakar Nagar",
      defaultCity: "Bengaluru",
      defaultPincode: "560092",
    },
  });

  const farmerUser1 = await prisma.user.create({
    data: {
      name: "Ramesh Gowda",
      email: "farmer@greenbellsfarm.com",
      phone: "+91 99001 44556",
      passwordHash,
      role: "FARMER",
    },
  });

  const farmerUser2 = await prisma.user.create({
    data: {
      name: "Lakshmi Narayana",
      email: "lakshmi@greenbellsfarm.com",
      phone: "+91 98804 77889",
      passwordHash,
      role: "FARMER",
    },
  });

  await prisma.user.create({
    data: {
      name: "Amith M (Admin)",
      email: "admin@greenbellsfarm.com",
      phone: "+91 80505 42133",
      passwordHash,
      role: "ADMIN",
    },
  });

  // 2. Farm Profiles
  const nelamangala = await prisma.farmProfile.create({
    data: {
      userId: farmerUser1.id,
      farmName: "Nelamangala Bio-Cluster",
      farmerName: "Ramesh Gowda",
      village: "Thyamagondlu, Nelamangala",
      district: "Bengaluru Rural",
      distanceKm: 28,
      bio: "Zero-chemical bio-dynamic vegetable grower cultivating leafy greens, okra, and seasonal crates 28 km from North Bengaluru.",
      harvestSchedule: "5:30 AM Dawn Harvest · Same-day Bengaluru Delivery",
      phone: "+91 99001 44556",
      isVerified: true,
    },
  });

  const doddaballapura = await prisma.farmProfile.create({
    data: {
      userId: farmerUser2.id,
      farmName: "Doddaballapura Heirloom & Dairy Collective",
      farmerName: "Lakshmi Narayana",
      village: "Madure, Doddaballapura",
      district: "Bengaluru Rural",
      distanceKm: 36,
      bio: "Regenerative heirloom tomato, orchard fruit, A2 Gir dairy, and cold-pressed pantry collective.",
      harvestSchedule: "5:15 AM Harvest & Chilled Dispatch",
      phone: "+91 98804 77889",
      isVerified: true,
    },
  });

  // 3. Categories
  const catBoxes = await prisma.category.create({
    data: {
      slug: "harvest-boxes",
      name: "Harvest Boxes",
      description: "Curated seasonal farm-to-home crates",
      taxRatePct: 0,
      sortOrder: 1,
    },
  });

  const catLeafy = await prisma.category.create({
    data: {
      slug: "leafy-greens",
      name: "Leafy Greens",
      description: "Dawn-harvested greens under 40 km from Bengaluru",
      taxRatePct: 0,
      sortOrder: 2,
    },
  });

  const catVeggies = await prisma.category.create({
    data: {
      slug: "field-veggies",
      name: "Field Veggies",
      description: "Zero-spray heirloom vegetables",
      taxRatePct: 0,
      sortOrder: 3,
    },
  });

  const catFruits = await prisma.category.create({
    data: {
      slug: "tree-fruits",
      name: "Tree Fruits",
      description: "Carbide-free, naturally ripened orchard fruits",
      taxRatePct: 0,
      sortOrder: 4,
    },
  });

  const catDairy = await prisma.category.create({
    data: {
      slug: "a2-dairy",
      name: "Pure A2 Dairy",
      description: "Single-origin Gir cow milk & fresh paneer",
      taxRatePct: 0,
      sortOrder: 5,
    },
  });

  const catPantry = await prisma.category.create({
    data: {
      slug: "artisanal-pantry",
      name: "Artisanal Pantry",
      description: "Wood cold-pressed oils, raw honey & A2 ghee (5% GST)",
      taxRatePct: 5,
      sortOrder: 6,
    },
  });

  // 4. Products (12 SKUs)
  const products = await Promise.all([
    prisma.product.create({
      data: {
        slug: "daily-harvest-box",
        name: "Daily Harvest Box",
        description:
          "5.5 kg curated seasonal veggies, 3 crisp greens bunches, and culinary root herbs harvested at 5:30 AM.",
        photoUrl: "/images/products/harvest-box.svg",
        priceInr: 599,
        unit: "5.5 kg Crate",
        stockQty: 35,
        harvestNote: "Harvested 5:30 AM · Delivered in < 12 hours",
        categoryId: catBoxes.id,
        farmProfileId: nelamangala.id,
      },
    }),
    prisma.product.create({
      data: {
        slug: "family-wellness-crate",
        name: "Family Wellness Crate",
        description:
          "9.0 kg organic field & leafy veggies + 3.0 kg tree-ripened fruits + fresh microgreens for families.",
        photoUrl: "/images/products/harvest-box.svg",
        priceInr: 1099,
        unit: "12 kg Crate",
        stockQty: 24,
        harvestNote: "Dawn harvested · Returnable sanitized crate",
        categoryId: catBoxes.id,
        farmProfileId: doddaballapura.id,
      },
    }),
    prisma.product.create({
      data: {
        slug: "spinach-methi-duo",
        name: "Dawn Spinach & Methi Duo",
        description:
          "Tender baby palak and aromatic kasuri methi, ozone hydro-cleaned with zero pesticide residue.",
        photoUrl: "/images/products/leafy-greens.svg",
        priceInr: 68,
        unit: "500 g",
        stockQty: 60,
        harvestNote: "36h fresh window · 0.00 ppm residue assayed",
        categoryId: catLeafy.id,
        farmProfileId: nelamangala.id,
      },
    }),
    prisma.product.create({
      data: {
        slug: "tuscan-kale-red-amaranth",
        name: "Tuscan Kale & Red Amaranth",
        description:
          "Antioxidant-rich dark Tuscan kale paired with iron-dense native red amaranth from bio-compost beds.",
        photoUrl: "/images/products/leafy-greens.svg",
        priceInr: 98,
        unit: "400 g Pack",
        stockQty: 40,
        harvestNote: "Dawn picked · Chilled at 4°C in transit",
        categoryId: catLeafy.id,
        farmProfileId: nelamangala.id,
      },
    }),
    prisma.product.create({
      data: {
        slug: "heirloom-desi-tomatoes",
        name: "Heirloom Desi Tomatoes",
        description:
          "Vine-ripened open-pollinated nattu tomatoes grown naturally without wax or artificial ripening.",
        photoUrl: "/images/products/tomatoes.svg",
        priceInr: 64,
        unit: "1 kg",
        stockQty: 75,
        harvestNote: "Vine-ripened · 72h shelf freshness",
        categoryId: catVeggies.id,
        farmProfileId: doddaballapura.id,
      },
    }),
    prisma.product.create({
      data: {
        slug: "baby-okra-purple-brinjal",
        name: "Baby Okra & Purple Brinjal",
        description:
          "Snap-fresh morning-picked tender bhindi paired with heirloom glossy purple brinjal.",
        photoUrl: "/images/products/okra-brinjal.svg",
        priceInr: 89,
        unit: "1 kg Combo",
        stockQty: 50,
        harvestNote: "Morning harvest · Zero chemical spray",
        categoryId: catVeggies.id,
        farmProfileId: nelamangala.id,
      },
    }),
    prisma.product.create({
      data: {
        slug: "carbide-free-pomegranate-papaya",
        name: "Ruby Pomegranate & Red Papaya",
        description:
          "Tree-ripened Bhagwa pomegranates and honey-sweet papaya harvested without calcium carbide.",
        photoUrl: "/images/products/fruits.svg",
        priceInr: 199,
        unit: "1.5 kg Pack",
        stockQty: 42,
        harvestNote: "Naturally tree-ripened · 5-day freshness",
        categoryId: catFruits.id,
        farmProfileId: doddaballapura.id,
      },
    }),
    prisma.product.create({
      data: {
        slug: "tree-ripened-kesar-mangoes",
        name: "Hay-Ripened Kesar Mangoes",
        description:
          "Aromatic direct-orchard Kesar mangoes ripened naturally in paddy hay with zero ethylene spray.",
        photoUrl: "/images/products/fruits.svg",
        priceInr: 349,
        unit: "2 kg Crate",
        stockQty: 22,
        harvestNote: "Limited seasonal batch · Orchard direct",
        categoryId: catFruits.id,
        farmProfileId: doddaballapura.id,
      },
    }),
    prisma.product.create({
      data: {
        slug: "pure-a2-gir-milk",
        name: "Pure A2 Gir Cow Milk",
        description:
          "Raw unadulterated Gir cow A2 milk chilled to 3°C in sanitized returnable glass bottles.",
        photoUrl: "/images/products/a2-dairy.svg",
        priceInr: 95,
        unit: "1 Liter Bottle",
        stockQty: 90,
        harvestNote: "Morning milking · Chilled 3°C glass bottle",
        categoryId: catDairy.id,
        farmProfileId: doddaballapura.id,
      },
    }),
    prisma.product.create({
      data: {
        slug: "artisanal-a2-paneer",
        name: "Artisanal A2 Malai Paneer",
        description:
          "Fresh lemon-curdled A2 Gir paneer prepared at dawn in glass jars with zero preservatives.",
        photoUrl: "/images/products/a2-dairy.svg",
        priceInr: 145,
        unit: "250 g Jar",
        stockQty: 30,
        harvestNote: "Prepared fresh daily · 48h refrigerated",
        categoryId: catDairy.id,
        farmProfileId: doddaballapura.id,
      },
    }),
    prisma.product.create({
      data: {
        slug: "wood-pressed-groundnut-oil",
        name: "Wood Cold-Pressed Groundnut Oil",
        description:
          "Unrefined single-origin groundnut oil pressed below 38°C in wooden lakdi ghani.",
        photoUrl: "/images/products/pantry-oil-honey.svg",
        priceInr: 395,
        unit: "1 Liter Bottle",
        stockQty: 45,
        harvestNote: "Solar ghani batch · 5% GST applicable",
        categoryId: catPantry.id,
        farmProfileId: doddaballapura.id,
      },
    }),
    prisma.product.create({
      data: {
        slug: "raw-forest-honey-ghee-combo",
        name: "Raw Forest Honey & Bilona Ghee",
        description:
          "Unheated wild forest honey paired with hand-churned A2 Bilona desi ghee.",
        photoUrl: "/images/products/pantry-oil-honey.svg",
        priceInr: 890,
        unit: "500 ml Combo",
        stockQty: 26,
        harvestNote: "Small-batch apothecary jars · 5% GST",
        categoryId: catPantry.id,
        farmProfileId: nelamangala.id,
      },
    }),
  ]);

  const box = products[0];
  const palak = products[2];
  const milk = products[8];
  const oil = products[10];

  // 5. Seed 2 realistic sample orders
  await prisma.order.create({
    data: {
      orderNumber: "GB-20261221-1001",
      receiptToken: "rcpt-seed-1001",
      userId: customerUser.id,
      customerName: customerUser.name,
      customerEmail: customerUser.email,
      customerPhone: customerUser.phone,
      deliveryAddress: customerUser.defaultAddress ?? "T4-902, Sahakar Nagar",
      deliveryCity: "Bengaluru",
      deliveryPincode: "560092",
      deliveryNotes: "Leave crate with security gate if unavailable; collect 2 empty glass bottles.",
      paymentMethod: "UPI_PREORDER",
      paymentStatus: "PREORDER_CONFIRMED",
      subtotalInr: 762,
      deliveryFeeInr: 0,
      taxInr: 0,
      totalInr: 762,
      status: "HARVESTED_PACKED",
      sheetsSyncStatus: "NOT_CONFIGURED",
      sheetsLastError: "Configure Google Sheets env vars in .env to sync",
      items: {
        create: [
          {
            productId: box.id,
            farmProfileId: box.farmProfileId,
            productNameSnapshot: box.name,
            farmNameSnapshot: nelamangala.farmName,
            unitSnapshot: box.unit,
            quantity: 1,
            unitPriceInr: box.priceInr,
            taxRatePct: 0,
            lineTotalInr: box.priceInr,
          },
          {
            productId: palak.id,
            farmProfileId: palak.farmProfileId,
            productNameSnapshot: palak.name,
            farmNameSnapshot: nelamangala.farmName,
            unitSnapshot: palak.unit,
            quantity: 1,
            unitPriceInr: palak.priceInr,
            taxRatePct: 0,
            lineTotalInr: palak.priceInr,
          },
          {
            productId: milk.id,
            farmProfileId: milk.farmProfileId,
            productNameSnapshot: milk.name,
            farmNameSnapshot: doddaballapura.farmName,
            unitSnapshot: milk.unit,
            quantity: 1,
            unitPriceInr: milk.priceInr,
            taxRatePct: 0,
            lineTotalInr: milk.priceInr,
          },
        ],
      },
      statusHistory: {
        create: [
          {
            status: "ORDER_PLACED",
            note: "Customer pre-order locked for dawn harvest",
            updatedByRole: "CUSTOMER",
            updatedByName: customerUser.name,
          },
          {
            status: "CONFIRMED",
            note: "Farm harvest allocation confirmed",
            updatedByRole: "FARMER",
            updatedByName: nelamangala.farmerName,
          },
          {
            status: "HARVESTED_PACKED",
            note: "Harvested at 5:30 AM and packed in returnable crate",
            updatedByRole: "FARMER",
            updatedByName: nelamangala.farmerName,
          },
        ],
      },
    },
  });

  await prisma.order.create({
    data: {
      orderNumber: "GB-20261221-1002",
      receiptToken: "rcpt-seed-1002",
      userId: customerUser.id,
      customerName: customerUser.name,
      customerEmail: customerUser.email,
      customerPhone: customerUser.phone,
      deliveryAddress: customerUser.defaultAddress ?? "T4-902, Sahakar Nagar",
      deliveryCity: "Bengaluru",
      deliveryPincode: "560092",
      deliveryNotes: "Call on arrival",
      paymentMethod: "PAY_ON_DELIVERY",
      paymentStatus: "PREORDER_CONFIRMED",
      subtotalInr: 395,
      deliveryFeeInr: 39,
      taxInr: 20,
      totalInr: 454,
      status: "ORDER_PLACED",
      sheetsSyncStatus: "NOT_CONFIGURED",
      sheetsLastError: "Configure Google Sheets env vars in .env to sync",
      items: {
        create: [
          {
            productId: oil.id,
            farmProfileId: oil.farmProfileId,
            productNameSnapshot: oil.name,
            farmNameSnapshot: doddaballapura.farmName,
            unitSnapshot: oil.unit,
            quantity: 1,
            unitPriceInr: oil.priceInr,
            taxRatePct: 5,
            lineTotalInr: oil.priceInr,
          },
        ],
      },
      statusHistory: {
        create: [
          {
            status: "ORDER_PLACED",
            note: "Order queued for dispatch",
            updatedByRole: "CUSTOMER",
            updatedByName: customerUser.name,
          },
        ],
      },
    },
  });

  console.log("Seeded Green Bells database successfully!");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
