#!/usr/bin/env bash
# AML ProtoType — one-command launcher for macOS / Linux.
# On Windows use start.bat instead.
set -euo pipefail
cd "$(dirname "$0")"

echo "================================================"
echo "  AML ProtoType - AI Transaction Monitoring"
echo "================================================"
echo

if [ ! -f "frontend/dist/index.html" ]; then
  echo "[1/3] Building React frontend (first run only)..."
  (
    cd frontend
    if [ ! -d node_modules ]; then
      echo "      Installing dependencies..."
      npm install
    fi
    npm run build
  )
else
  echo "[1/3] Frontend build found."
fi

echo "[2/3] Starting FastAPI backend..."
(cd backend && python -m uvicorn main:app --host 127.0.0.1 --port 8000) &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT

echo "[3/3] Opening dashboard at http://127.0.0.1:8000"
sleep 4
if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://127.0.0.1:8000" >/dev/null 2>&1 || true
elif command -v open >/dev/null 2>&1; then
  open "http://127.0.0.1:8000"
fi

echo
echo "Dashboard: http://127.0.0.1:8000  (Ctrl+C to stop)"
wait "$SERVER_PID"
