# Green Bells — Production Deployment Runbook

## 1. Environment & Secrets
1. Copy `backend/.env.example` to `backend/.env.prod` and set strong random values for:
   - `JWT_SECRET` (32+ chars), `OTP_HMAC_SECRET`, `MFA_ENCRYPTION_KEY` (64 hex chars = 32 bytes)
   - `DATABASE_URL` (`postgresql://gb_app:<STRONG_PW>@postgres:5432/green_bells`)
   - `REDIS_URL` (`redis://:<STRONG_PW>@redis:6379`)
   - `CORS_ORIGINS` (`https://admin.greenbells.in`)
   - `AWS_REGION`, `AWS_S3_BUCKET`, `CDN_BASE_URL`
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - `FIREBASE_SERVICE_ACCOUNT_JSON`
   - `SMS_PROVIDER` (configure MSG91/Twilio adapter in `notifications.service.ts` before launch)

## 2. Launch Server Stack (VPS / EC2 / DigitalOcean)
```bash
cd green-bells-v2/infra
POSTGRES_PASSWORD='<STRONG_PW>' \
REDIS_PASSWORD='<STRONG_PW>' \
API_DOMAIN='api.greenbells.in' \
ADMIN_DOMAIN='admin.greenbells.in' \
docker compose -f docker-compose.prod.yml up -d --build
```
Caddy automatically provisions and renews HTTPS certificates for both domains.

## 3. Bootstrap Admin Account & Enable 2FA
```bash
docker compose -f docker-compose.prod.yml exec \
  -e ADMIN_EMAIL=admin@greenbells.in \
  -e ADMIN_PASSWORD='<VERY_STRONG_PW>' \
  backend node dist/scripts/create-admin.js
```
Sign in at `https://admin.greenbells.in` → **2FA & Logs** → enable TOTP 2FA immediately.

## 4. Configure External Services
- **Razorpay Webhook:** Set URL to `https://api.greenbells.in/api/v1/payments/webhook`, subscribe to `payment.captured` and `payment.failed`, and store the exact signing secret in `RAZORPAY_WEBHOOK_SECRET`.
- **AWS S3 CORS (for Admin browser photo uploads):** Allow `PUT` from `https://admin.greenbells.in` with `Content-Type` header. Serve objects through CloudFront (`CDN_BASE_URL`).
- **Firebase:** Add `google-services.json` (Android) and `GoogleService-Info.plist` (iOS) in `mobile/` before release builds.

## 5. Daily Backups & Restore Drills
```bash
# Crontab (runs daily at 02:00 UTC)
0 2 * * * S3_BACKUP_BUCKET=green-bells-backups /opt/green-bells/infra/backup-postgres.sh >> /var/log/gb-backup.log 2>&1

# Weekly restore test
./infra/verify-restore.sh /var/backups/green-bells/green_bells-<STAMP>.sql.gz
```

## 6. Flutter Mobile Release Builds
```bash
cd mobile
# Customer App (Android App Bundle)
flutter build appbundle --release -t lib/main_customer.dart \
  --dart-define=API_BASE_URL=https://api.greenbells.in/api/v1

# Delivery Partner App (Android App Bundle)
flutter build appbundle --release -t lib/main_partner.dart \
  --dart-define=API_BASE_URL=https://api.greenbells.in/api/v1
```
*(Use `flutter build ipa` on macOS for iOS App Store releases.)*
