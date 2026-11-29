#!/bin/bash
# ==============================================================================
# JobSpy Backend Automated Startup Script (macOS / Linux)
# ==============================================================================
set -e

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

PORT=8000

echo "🔍 Checking environment..."

# 1. Check & Create Virtual Environment if missing
if [ ! -d ".venv" ] || [ ! -x ".venv/bin/python" ]; then
    echo "📦 Creating virtual environment (.venv)..."
    
    # Locate best available Python 3.10+
    PYTHON_CMD=""
    if command -v python3.12 >/dev/null 2>&1; then
        PYTHON_CMD="python3.12"
    elif command -v python3.11 >/dev/null 2>&1; then
        PYTHON_CMD="python3.11"
    elif command -v python3.10 >/dev/null 2>&1; then
        PYTHON_CMD="python3.10"
    elif command -v python3 >/dev/null 2>&1; then
        PYTHON_CMD="python3"
    elif command -v python >/dev/null 2>&1; then
        PYTHON_CMD="python"
    else
        echo "❌ Python is not installed. Please install Python 3.10 or higher."
        exit 1
    fi

    "$PYTHON_CMD" -m venv .venv
    echo "✅ Virtual environment created."
fi

VENV_PYTHON="./.venv/bin/python"

# 2. Install Dependencies directly inside .venv
if [ ! -f ".venv/.installed" ]; then
    echo "📦 Installing backend dependencies inside virtual environment..."
    "$VENV_PYTHON" -m pip install --upgrade pip
    "$VENV_PYTHON" -m pip install -r backend/requirements.txt
    touch .venv/.installed
    echo "✅ Dependencies installed successfully."
fi

# 3. Check & Initialize .env files if missing
if [ ! -f "backend/.env" ] && [ -f "backend/.env.example" ]; then
    echo "⚙️ Initializing backend/.env from template..."
    cp backend/.env.example backend/.env
fi

# 4. Clean up any process already occupying port 8000
EXISTING_PID=$(lsof -ti :$PORT 2>/dev/null || true)
if [ -n "$EXISTING_PID" ]; then
    echo "🧹 Cleaning up existing process on port $PORT (PID: $EXISTING_PID)..."
    kill -9 $EXISTING_PID 2>/dev/null || true
    sleep 1
fi

# 5. Start the Uvicorn server using the explicit venv python binary
echo "🚀 Starting JobSpy Backend on http://127.0.0.1:$PORT ..."
echo "ℹ️  Keep this terminal window open while using the Chrome extension."
exec "$VENV_PYTHON" -m uvicorn backend.app.main:app  --host 127.0.0.1 --port "$PORT"

