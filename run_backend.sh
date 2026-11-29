#!/bin/bash
cd "$(dirname "$0")"
PY=$(command -v python3.11 || command -v python3)
if [ -z "$PY" ]; then
    echo "❌ Python 3 not found. Install from https://www.python.org/downloads/"
    exit 1
fi
echo "🔍 Setting up environment..."
if [ ! -f ".venv/.installed" ]; then
    rm -rf .venv
    "$PY" -m venv .venv
    ./.venv/bin/pip install -r backend/requirements.txt && touch .venv/.installed || { echo "❌ Install failed"; exit 1; }
fi
if [ ! -f "backend/.env" ]; then
    cp backend/.env.example backend/.env
fi
lsof -ti:8000 | xargs kill -9 2>/dev/null || true
echo "🚀 Starting JobSpy Backend..."
./.venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
