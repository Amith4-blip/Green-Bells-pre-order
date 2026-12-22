#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo "==> 1/4 PostgreSQL schema tests"
docker exec -i green-bells-postgres psql -U gb_app -d green_bells -v ON_ERROR_STOP=1 < "$ROOT/backend/db/tests/001_schema_tests.sql"

echo "==> 2/4 NestJS backend unit & build checks"
(cd "$ROOT/backend" && npm test && npm run build)

echo "==> 3/4 React admin panel tests & build"
(cd "$ROOT/admin-web" && npm test && npm run build)

echo "==> 4/4 Flutter mobile tests (Customer + Partner)"
(cd "$ROOT/mobile" && flutter test)

echo "ALL CHECKS COMPLETED"
