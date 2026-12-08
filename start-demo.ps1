$ErrorActionPreference = "Stop"

Write-Host "=== TeamMatch Evaluation & Demo Launcher ===" -ForegroundColor Yellow

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $root "backend"
$frontend = Join-Path $root "frontend"

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Error "Node.js 20+ LTS is required. Install from https://nodejs.org/ or run: winget install OpenJS.NodeJS.LTS"
  exit 1
}

if (-not (Test-Path (Join-Path $backend ".env"))) {
  Copy-Item (Join-Path $backend ".env.example") (Join-Path $backend ".env")
}
if (-not (Test-Path (Join-Path $frontend ".env.local"))) {
  Copy-Item (Join-Path $frontend ".env.example") (Join-Path $frontend ".env.local")
}

Write-Host "1/4 Installing backend dependencies..."
Push-Location $backend
npm install
npm run demo:setup
Pop-Location

Write-Host "2/4 Installing frontend dependencies..."
Push-Location $frontend
npm install
Pop-Location

Write-Host "3/4 Starting Backend API (http://localhost:4000)..."
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$backend'; npm run dev"

Write-Host "4/4 Starting Frontend App (http://localhost:3000)..."
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$frontend'; npm run dev"

Write-Host "`nReady! Open http://localhost:3000 and click '1-Click General Demo' (no signup needed)." -ForegroundColor Green
Write-Host "To run automated API & security tests: cd backend; npm test"
