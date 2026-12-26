# Green Bells — QA & Testing Checklist

## Automated Test Suites
| Layer | Command | What It Verifies |
|---|---|---|
| **Database Schema** | `backend/db/tests/001_schema_tests.sql` | Role auth checks, order total math, pending/delivered views, soft-hide FK protection, webhook uniqueness, single active delivery, non-negative stock |
| **Backend Unit** | `cd backend && npm test` | INR paise pricing & offers, ₹499 free-delivery rule, status transitions, cancel-before-packing cutoff, HMAC webhook verification, duplicate webhook guard, OTP & COD checks |
| **Backend Live E2E** | `RUN_INTEGRATION_TESTS=1 npm test -- test/integration-e2e.spec.ts` | Real Postgres COD lifecycle, locked prices, cancel restore, Razorpay webhook replay idempotency |
| **Admin Web** | `cd admin-web && npm test` | Paise formatting & `OrdersPage` "Not yet delivered" / "Delivered" auto-updating lists |
| **Flutter Mobile** | `cd mobile-shared && flutter test`, `cd customer-app && flutter test`, `cd partner-app && flutter test` | INR formatting, cancel cutoff, `ProductCard` widget, `PartnerCashSummary` unsettled COD |

## Failure & Edge-Case Matrix (from PRD page 6)
- [ ] **Online payment fails:** Order stays `PLACED` (`payment_status = FAILED`); stock is **not** deducted; customer retries via `POST /payments/:orderId/retry`.
- [ ] **Duplicate webhook delivery:** Second identical `event_id` returns `200 { duplicate: true }`; stock is deducted only once.
- [ ] **Product out of stock during checkout:** Transaction rolls back cleanly with `400 Insufficient stock` (zero partial order created).
- [ ] **Customer unavailable:** Partner marks `DELIVERY_FAILED`; order stays in Admin **Not yet delivered** list; Admin can re-pack & reassign a new partner (new `attempt_number`).
- [ ] **Damaged or stale item:** Customer submits report via `POST /orders/:id/issues`; Admin resolves refund/replacement from `/issues`.
- [ ] **Removing a product:** Soft-hides from customer catalogue (`is_active = FALSE, deleted_at = NOW()`); remains intact in historical orders.
- [ ] **Role escalation attempts:** Customer token calling `/admin/*` or `/deliveries/*` returns `403 Forbidden`; Partner calling `/admin/*` returns `403 Forbidden`.
- [ ] **Admin 2FA:** Admin login without valid 6-digit TOTP code returns `mfaRequired: true` and no JWT.
