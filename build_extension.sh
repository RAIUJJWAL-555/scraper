#!/bin/bash
# ==============================================================================
# Build & Package JobSpy Chrome Extension (Manifest V3)
# ==============================================================================
set -e

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

echo "1. Building frontend with relative assets..."
npm --prefix frontend run build:ext

echo "2. Packaging extension ZIP..."
cd frontend/dist
rm -f "$PROJECT_DIR/scraper-extension.zip"
zip -r "$PROJECT_DIR/scraper-extension.zip" . -x "*.DS_Store" -x "*.map"

echo "Done! Packaged extension created at:"
ls -lh "$PROJECT_DIR/scraper-extension.zip"
