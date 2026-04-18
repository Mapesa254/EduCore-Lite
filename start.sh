#!/bin/bash
set -e

# ============================================================================
# EduCore Lite - Startup Script (Linux/macOS)
# ============================================================================

echo ""
echo "============================================================================"
echo "  EduCore Lite — College Management System"
echo "============================================================================"
echo ""

# ─── Check for Python ───────────────────────────────────────────────────────
echo "Checking Python Installation..."
if ! command -v python3 &> /dev/null; then
    echo "[ERROR] Python 3 not found. Please install Python 3.8+"
    exit 1
fi
echo "[OK] Python found: $(python3 --version)"
echo ""

# ─── Check for Node.js ──────────────────────────────────────────────────────
echo "Checking Node.js Installation..."
if ! command -v node &> /dev/null; then
    echo "[ERROR] Node.js not found. Please install Node.js 16+"
    exit 1
fi
if ! command -v npm &> /dev/null; then
    echo "[ERROR] npm not found. Please install Node.js with npm."
    exit 1
fi
echo "[OK] Node.js found: $(node --version)"
echo "[OK] npm found: $(npm --version)"
echo ""

# ─── Setup Backend ──────────────────────────────────────────────────────────
echo "Setting up Backend..."
cd "$(dirname "$0")/backend" || exit 1

if [ ! -d .venv ]; then
    echo "Creating virtual environment..."
    python3 -m venv .venv
fi

echo "Activating virtual environment..."
source .venv/bin/activate

echo "Installing/Updating Python dependencies..."
pip install -r requirements.txt
echo "[OK] Backend dependencies installed"
echo ""

# ─── Setup Frontend ─────────────────────────────────────────────────────────
echo "Setting up Frontend..."
cd "$(dirname "$0")/electron" || exit 1

echo "Installing npm dependencies..."
npm install
echo "[OK] Frontend dependencies installed"
echo ""

# ─── Start Application ──────────────────────────────────────────────────────
echo ""
echo "============================================================================"
echo "Starting EduCore Lite..."
echo "============================================================================"
echo ""

npm start


