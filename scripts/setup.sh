#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════
# OmniClaw — One-Command Setup
# ═══════════════════════════════════════════════════════════════════════════

set -euo pipefail

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m'

echo -e "${CYAN}"
echo '╔══════════════════════════════════════════════════════════════╗'
echo '║                                                              ║'
echo '║   🦀  O M N I C L A W   Setup                               ║'
echo '║                                                              ║'
echo '╚══════════════════════════════════════════════════════════════╝'
echo -e "${NC}"

# Check Node.js
echo -e "${YELLOW}[1/5]${NC} Checking Node.js..."
if command -v node &> /dev/null; then
    echo -e "  ${GREEN}✓${NC} Node.js $(node --version) found"
else
    echo -e "  ${RED}✗${NC} Node.js not found. Install from https://nodejs.org"
    exit 1
fi

# Check Rust
echo -e "${YELLOW}[2/5]${NC} Checking Rust..."
if command -v cargo &> /dev/null; then
    echo -e "  ${GREEN}✓${NC} Cargo $(cargo --version | cut -d' ' -f2) found"
else
    echo -e "  ${YELLOW}!${NC} Rust not found. Install: curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh"
    echo "  Skipping Rust build..."
fi

# Install npm dependencies
echo -e "${YELLOW}[3/5]${NC} Installing npm dependencies..."
npm install --silent 2>/dev/null || npm install
echo -e "  ${GREEN}✓${NC} npm dependencies installed"

# Create cache directory
echo -e "${YELLOW}[4/5]${NC} Creating cache directory..."
mkdir -p cache
echo -e "  ${GREEN}✓${NC} cache/ directory ready"

# Create .env from example if not exists
if [ ! -f .env ]; then
    cp .env.example .env
    echo -e "  ${GREEN}✓${NC} .env created from .env.example"
else
    echo -e "  ${GREEN}✓${NC} .env already exists"
fi

# Build Rust runtime (optional)
echo -e "${YELLOW}[5/5]${NC} Building Rust runtime..."
if command -v cargo &> /dev/null; then
    (cd runtime && cargo build --release 2>&1) && \
        echo -e "  ${GREEN}✓${NC} Rust runtime built" || \
        echo -e "  ${YELLOW}!${NC} Rust build failed (optional — TypeScript agents work fine without it)"
else
    echo -e "  ${YELLOW}!${NC} Skipped (Rust not installed)"
fi

echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║  Setup complete! Run OmniClaw:                              ║${NC}"
echo -e "${GREEN}║                                                              ║${NC}"
echo -e "${GREEN}║    npm start                                                 ║${NC}"
echo -e "${GREEN}║                                                              ║${NC}"
echo -e "${GREEN}║  Then open: http://localhost:3737                            ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""
