#!/bin/bash
# ==============================================================================
# Script to reliably start the JobSpy Scraper Backend
# ==============================================================================

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

PORT=8000
HOST="127.0.0.1"

echo "Checking if port $PORT is already in use..."
EXISTING_PID=$(lsof -ti :$PORT)
if [ -n "$EXISTING_PID" ]; then
    echo "Found existing process on port $PORT (PID: $EXISTING_PID). Stopping it..."
    kill -9 $EXISTING_PID 2>/dev/null
    sleep 1
fi

echo "Starting JobSpy Backend on http://$HOST:$PORT ..."
exec python3 -m uvicorn backend.app.main:app --host "$HOST" --port "$PORT"

