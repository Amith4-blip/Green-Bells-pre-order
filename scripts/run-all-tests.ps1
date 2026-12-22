$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

Write-Host "==> 1/4 PostgreSQL schema tests" -ForegroundColor Green
Get-Content "$root\backend\db\tests\001_schema_tests.sql" -Raw |
  docker exec -i green-bells-postgres psql -U gb_app -d green_bells -v ON_ERROR_STOP=1

Write-Host "==> 2/4 NestJS backend unit & build checks" -ForegroundColor Green
Push-Location "$root\backend"
npm test
npm run build
Pop-Location

Write-Host "==> 3/4 React admin panel tests & build" -ForegroundColor Green
Push-Location "$root\admin-web"
npm test
npm run build
Pop-Location

Write-Host "==> 4/4 Flutter mobile tests (Customer + Partner)" -ForegroundColor Green
Push-Location "$root\mobile"
flutter test
Pop-Location

Write-Host "ALL CHECKS COMPLETED" -ForegroundColor Green
