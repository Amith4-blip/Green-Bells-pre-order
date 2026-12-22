# Step 1 — Green Bells Database Schema (PostgreSQL 16 + Redis 7)

## Setup & Run Commands
```powershell
cd C:\Users\Admin\Downloads\Green-Bells-pre-order-main\green-bells-v2
docker compose up -d

# Wait until postgres is healthy, then verify tables
docker exec -it green-bells-postgres psql -U gb_app -d green_bells -c "\dt"

# Seed development data (PowerShell)
Get-Content backend/db/seeds/001_seed.sql -Raw | docker exec -i green-bells-postgres psql -U gb_app -d green_bells -v ON_ERROR_STOP=1

# Run database constraint & view tests (rolls back cleanly)
Get-Content backend/db/tests/001_schema_tests.sql -Raw | docker exec -i green-bells-postgres psql -U gb_app -d green_bells -v ON_ERROR_STOP=1
```

On bash / macOS / Linux, replace `Get-Content ... -Raw |` with `<`:
```bash
docker exec -i green-bells-postgres psql -U gb_app -d green_bells -v ON_ERROR_STOP=1 < backend/db/seeds/001_seed.sql
docker exec -i green-bells-postgres psql -U gb_app -d green_bells -v ON_ERROR_STOP=1 < backend/db/tests/001_schema_tests.sql
```
