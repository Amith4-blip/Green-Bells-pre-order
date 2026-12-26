#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo "==> 1/6 PostgreSQL schema tests"
docker exec -i gb-app-postgres psql -U gb_app -d green_bells -v ON_ERROR_STOP=1 < "$ROOT/backend/db/tests/001_schema_tests.sql"

echo "==> 2/6 NestJS backend unit & build checks"
(cd "$ROOT/backend" && npm test && npm run build)

echo "==> 3/6 React admin panel tests & build"
(cd "$ROOT/admin-web" && npm test && npm run build)

echo "==> 4/6 Flutter shared package tests"
(cd "$ROOT/mobile-shared" && flutter test)

echo "==> 5/6 Flutter customer app tests"
(cd "$ROOT/customer-app" && flutter test)

echo "==> 6/6 Flutter delivery partner app tests"
(cd "$ROOT/partner-app" && flutter test)

echo "ALL CHECKS COMPLETED"
