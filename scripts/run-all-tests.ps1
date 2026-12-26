$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

Write-Host "==> 1/6 PostgreSQL schema tests" -ForegroundColor Green
Get-Content "$root\backend\db\tests\001_schema_tests.sql" -Raw |
  docker exec -i gb-app-postgres psql -U gb_app -d green_bells -v ON_ERROR_STOP=1

Write-Host "==> 2/6 NestJS backend unit & build checks" -ForegroundColor Green
Push-Location "$root\backend"
npm test
npm run build
Pop-Location

Write-Host "==> 3/6 React admin panel tests & build" -ForegroundColor Green
Push-Location "$root\admin-web"
npm test
npm run build
Pop-Location

Write-Host "==> 4/6 Flutter shared package tests" -ForegroundColor Green
Push-Location "$root\mobile-shared"
flutter test
Pop-Location

Write-Host "==> 5/6 Flutter customer app tests" -ForegroundColor Green
Push-Location "$root\customer-app"
flutter test
Pop-Location

Write-Host "==> 6/6 Flutter delivery partner app tests" -ForegroundColor Green
Push-Location "$root\partner-app"
flutter test
Pop-Location

Write-Host "ALL CHECKS COMPLETED" -ForegroundColor Green
