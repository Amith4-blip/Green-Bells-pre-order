# Step 1 — Green Bells Database Schema (PostgreSQL 16 + Redis 7)

## Setup & Test Commands (PowerShell)
```powershell
cd C:\Users\Admin\Downloads\Green-Bells-pre-order-main\green-bells-app
docker compose up -d

# Verify tables once Postgres is healthy
docker exec -it gb-app-postgres psql -U gb_app -d green_bells -c "\dt"

# Seed development data
Get-Content backend/db/seeds/001_seed.sql -Raw | docker exec -i gb-app-postgres psql -U gb_app -d green_bells -v ON_ERROR_STOP=1

# Run all 10 schema constraint & view tests (rolls back cleanly)
Get-Content backend/db/tests/001_schema_tests.sql -Raw | docker exec -i gb-app-postgres psql -U gb_app -d green_bells -v ON_ERROR_STOP=1
```

## Bash / macOS / Linux
```bash
docker compose up -d
docker exec -i gb-app-postgres psql -U gb_app -d green_bells -v ON_ERROR_STOP=1 < backend/db/seeds/001_seed.sql
docker exec -i gb-app-postgres psql -U gb_app -d green_bells -v ON_ERROR_STOP=1 < backend/db/tests/001_schema_tests.sql
```
