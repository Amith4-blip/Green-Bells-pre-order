#!/usr/bin/env bash
set -euo pipefail

# Verifies that the latest backup restores cleanly into a temporary database.
# Usage: ./infra/verify-restore.sh /var/backups/green-bells/green_bells-YYYYMMDDTHHMMSSZ.sql.gz

BACKUP_FILE="${1:?Pass path to .sql.gz backup file}"
PG_CONTAINER="${PG_CONTAINER:-green-bells-postgres}"
PG_USER="${POSTGRES_USER:-gb_app}"
TMP_DB="gb_restore_check_$(date +%s)"

echo "==> Creating temporary DB: $TMP_DB"
docker exec "$PG_CONTAINER" psql -U "$PG_USER" -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE $TMP_DB;"

cleanup() {
  echo "==> Dropping temporary DB: $TMP_DB"
  docker exec "$PG_CONTAINER" psql -U "$PG_USER" -d postgres -c "DROP DATABASE IF EXISTS $TMP_DB;" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "==> Restoring backup into $TMP_DB"
gunzip -c "$BACKUP_FILE" | docker exec -i "$PG_CONTAINER" psql -U "$PG_USER" -d "$TMP_DB" -v ON_ERROR_STOP=1 >/dev/null

echo "==> Verifying key table counts"
docker exec "$PG_CONTAINER" psql -U "$PG_USER" -d "$TMP_DB" -c "
  SELECT 'users' AS tbl, COUNT(*) FROM users
  UNION ALL SELECT 'products', COUNT(*) FROM products
  UNION ALL SELECT 'orders', COUNT(*) FROM orders
  UNION ALL SELECT 'payments', COUNT(*) FROM payments;
"
echo "==> RESTORE VERIFICATION PASSED"
