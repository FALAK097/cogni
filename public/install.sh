#!/usr/bin/env bash
set -euo pipefail

REPO_URL="${COGNI_REPO_URL:-https://github.com/FALAK097/cogni.git}"
INSTALL_DIR="${COGNI_DIR:-$PWD/cogni}"

if ! command -v git >/dev/null 2>&1; then
  echo "Cogni self-host needs git. Install git and run this command again." >&2
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "Cogni self-host needs Node.js 22 or newer. Install Node.js and run this command again." >&2
  exit 1
fi

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$NODE_MAJOR" -lt 22 ]; then
  echo "Cogni self-host needs Node.js 22 or newer (found $(node -v))." >&2
  exit 1
fi

if ! command -v pnpm >/dev/null 2>&1; then
  if command -v corepack >/dev/null 2>&1; then
    echo "Enabling pnpm with corepack..."
    corepack enable
    corepack prepare pnpm@11.5.0 --activate
  else
    echo "Installing pnpm 11.5.0..."
    npm install -g pnpm@11.5.0
  fi
fi

if [ -d "$INSTALL_DIR/.git" ]; then
  echo "Updating Cogni in $INSTALL_DIR..."
  git -C "$INSTALL_DIR" pull --ff-only
elif [ -d "$INSTALL_DIR" ] && [ -n "$(ls -A "$INSTALL_DIR" 2>/dev/null)" ]; then
  echo "$INSTALL_DIR already exists and is not a Cogni git checkout." >&2
  echo "Set COGNI_DIR to another directory or remove it, then try again." >&2
  exit 1
else
  echo "Installing Cogni into $INSTALL_DIR..."
  git clone --depth 1 "$REPO_URL" "$INSTALL_DIR"
fi

cd "$INSTALL_DIR"
echo "Installing dependencies..."
pnpm install

echo "Starting the Cogni self-host setup..."
node scripts/self-host.mjs
