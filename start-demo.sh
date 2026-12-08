#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"

echo "=== TeamMatch Evaluation & Demo Launcher ==="

[ -f "$BACKEND_DIR/.env" ] || cp "$BACKEND_DIR/.env.example" "$BACKEND_DIR/.env"
[ -f "$FRONTEND_DIR/.env.local" ] || cp "$FRONTEND_DIR/.env.example" "$FRONTEND_DIR/.env.local"

echo "1/4 Installing & seeding backend..."
cd "$BACKEND_DIR"
npm install
npm run demo:setup

echo "2/4 Installing frontend..."
cd "$FRONTEND_DIR"
npm install

echo "3/4 Starting backend (http://localhost:4000) & frontend (http://localhost:3000)..."
(cd "$BACKEND_DIR" && npm run dev) &
BACK_PID=$!
trap "kill $BACK_PID 2>/dev/null || true" EXIT

cd "$FRONTEND_DIR"
npm run dev
