#!/bin/bash
cd "$(dirname "$0")"
echo "🔍 Setting up environment..."
if [ ! -f ".venv/.installed" ]; then
    rm -rf .venv
    python3.11 -m venv .venv
    ./.venv/bin/pip install -r backend/requirements.txt && touch .venv/.installed
fi
if [ ! -f "backend/.env" ]; then
    cp backend/.env.example backend/.env
fi
lsof -ti:8000 | xargs kill -9 2>/dev/null || true
echo "🚀 Starting JobSpy Backend..."
./.venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
