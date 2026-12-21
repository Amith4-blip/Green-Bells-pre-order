# Green Bells — Farm-to-Customer Ordering Platform

Full-stack farm-to-customer marketplace with three connected role portals built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma (SQLite)**, and **Vitest**.

Original investor blueprint preserved at `green_bells_business_plan.html` and accessible at `/green_bells_business_plan.html`.

## Features

1. **Customer Storefront & Order Experience (`/`, `/orders`, `/orders/[orderNumber]/invoice`)**
   - Product catalog with local SVG product photos, farm origin details, harvest schedule, stock counts, search, and category filters.
   - Cart & checkout with server-calculated pricing (`₹39` delivery fee under `₹499`, free at `₹499+`; `5%` GST on packaged Artisanal Pantry items, `0%` on fresh produce/dairy), saved address support, and delivery notes.
   - Unique order numbers (`GB-YYYYMMDD-XXXX`), printable/PDF-ready invoices, and status-based order tracking with timestamped audit history.
   - **Live Location Note:** No hardware GPS device or driver location stream is connected; tracking accurately falls back to timestamped status updates (`lastUpdatedAt` + `OrderStatusHistory`). Connecting a driver GPS webhook or mobile app location stream is the only addition required for live map coordinates.
2. **Farmer Portal (`/farmer`)**
   - Role-gated (`FARMER`) management of own farm profile, own products (add, edit, pause/resume, delete), and fulfillment status updates (`CONFIRMED`, `HARVESTED_PACKED`, `OUT_FOR_DELIVERY`) strictly scoped to orders containing that farmer's products.
3. **Admin Operations & Google Sheets Sync (`/admin`)**
   - Role-gated (`ADMIN`) oversight of customers, farmers, products, and orders with search/filters, full status history updates, and server-side Google Sheets sync monitoring & retries.

## Local Setup

```powershell
cd C:\Users\amitm\Downloads\Green-Bells-pre-order-main\Green-Bells-pre-order-main
npm.cmd install
npx.cmd prisma generate
npx.cmd prisma db push
npm.cmd run db:seed
npm.cmd run dev
```

Open `http://localhost:3000`.

### Seeded Demo Accounts (Password: `greenbells123`)
- **Customer:** `customer@greenbellsfarm.com`
- **Farmer 1 (Nelamangala):** `farmer@greenbellsfarm.com`
- **Farmer 2 (Doddaballapura):** `lakshmi@greenbellsfarm.com`
- **Admin:** `admin@greenbellsfarm.com`

## Google Sheets Setup

See [docs/GOOGLE_SHEETS_SETUP.md](docs/GOOGLE_SHEETS_SETUP.md) for Google Cloud Service Account setup, required environment variables, and sheet headers.

## Checks & Tests

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```
