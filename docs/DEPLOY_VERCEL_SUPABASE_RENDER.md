# Deploy Green Bells — Vercel (Admin) + Render (API/Redis) + Supabase (PostgreSQL)

## 1. Set Up PostgreSQL on Supabase
1. Create a new project at https://supabase.com.
2. Open **SQL Editor** and run these two files from this repository in order:
   - `backend/db/migrations/001_initial_schema.sql`
   - `backend/db/seeds/001_seed.sql` *(optional dev catalogue/farmers/slots)*
3. Click **Connect** → copy the **Session pooler** or **Direct** PostgreSQL URI (`postgresql://...`).

## 2. Deploy NestJS API + Redis on Render
1. Go to https://dashboard.render.com → **New → Blueprint** → select `Amith4-blip/Green-Bells-pre-order` (`main`).
2. Render reads `render.yaml` and creates:
   - `green-bells-redis` (Redis / Key Value)
   - `green-bells-api` (Dockerized NestJS API)
3. Fill in the prompted secrets:
   - `DATABASE_URL` = your Supabase Postgres URI
   - `MFA_ENCRYPTION_KEY` = 64 hex chars (`openssl rand -hex 32`)
   - `CORS_ORIGINS` = your Vercel Admin URL (you can fill this after step 3)
   - Optional integrations: `AWS_*` (S3 images), `RAZORPAY_*` (online payments), `MSG91_*` or `TWILIO_*` (live OTP SMS), `FIREBASE_SERVICE_ACCOUNT_JSON` (push).
4. Once `green-bells-api` is live, open its **Shell** tab and create your real Admin login:
   ```bash
   ADMIN_EMAIL=admin@greenbells.in ADMIN_PASSWORD='<STRONG_PASSWORD>' node dist/scripts/create-admin.js
   ```
5. Note your live API URL: `https://green-bells-api.onrender.com/api/v1` (verify `/api/v1/categories` returns JSON).

## 3. Deploy React Admin Panel on Vercel
1. Go to https://vercel.com/new → import `Amith4-blip/Green-Bells-pre-order`.
2. Set **Root Directory** to `admin-web` (Vercel automatically picks up `admin-web/vercel.json`).
3. Add Environment Variable:
   - `VITE_API_BASE_URL` = `https://green-bells-api.onrender.com/api/v1`
4. Click **Deploy**.
5. Copy the resulting `https://<your-app>.vercel.app` URL and set it as `CORS_ORIGINS` on Render (`green-bells-api`), then save/redeploy.
6. Sign in to the Admin Panel and immediately enable **2FA** under **2FA & Logs**.

## 4. Configure Razorpay Webhook & Mobile Apps
- **Razorpay Webhook URL:** `https://green-bells-api.onrender.com/api/v1/payments/webhook` (`payment.captured`, `payment.failed`).
- **Flutter Customer App:**
  ```bash
  cd mobile
  flutter build appbundle --release -t lib/main_customer.dart \
    --dart-define=API_BASE_URL=https://green-bells-api.onrender.com/api/v1
  ```
- **Flutter Delivery Partner App:**
  ```bash
  cd mobile
  flutter build appbundle --release -t lib/main_partner.dart \
    --dart-define=API_BASE_URL=https://green-bells-api.onrender.com/api/v1
  ```
