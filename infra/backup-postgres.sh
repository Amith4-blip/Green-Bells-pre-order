#!/usr/bin/env bash
set -euo pipefail

# Daily PostgreSQL backup script for Green Bells
# Schedule via cron: 0 2 * * * /opt/green-bells/infra/backup-postgres.sh >> /var/log/gb-backup.log 2>&1

BACKUP_DIR="${BACKUP_DIR:-/var/backups/green-bells}"
PG_CONTAINER="${PG_CONTAINER:-green-bells-postgres}"
PG_USER="${POSTGRES_USER:-gb_app}"
PG_DB="${POSTGRES_DB:-green_bells}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
S3_BACKUP_BUCKET="${S3_BACKUP_BUCKET:-}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="$BACKUP_DIR/${PG_DB}-${STAMP}.sql.gz"

docker exec "$PG_CONTAINER" pg_dump -U "$PG_USER" -d "$PG_DB" --no-owner --no-privileges | gzip > "$OUT_FILE"
echo "[$(date -u)] Backup created: $OUT_FILE ($(du -h "$OUT_FILE" | cut -f1))"

if [[ -n "$S3_BACKUP_BUCKET" ]]; then
  aws s3 cp "$OUT_FILE" "s3://${S3_BACKUP_BUCKET}/postgres/$(basename "$OUT_FILE")" --sse AES256
  echo "[$(date -u)] Uploaded to s3://${S3_BACKUP_BUCKET}/postgres/"
fi

find "$BACKUP_DIR" -name "${PG_DB}-*.sql.gz" -mtime +"$RETENTION_DAYS" -delete
echo "[$(date -u)] Cleaned backups older than ${RETENTION_DAYS} days."
