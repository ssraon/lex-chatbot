#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v terraform >/dev/null 2>&1; then
  echo "terraform is required but not found in PATH."
  exit 1
fi

BACKEND_URL="$(terraform output -raw backend_function_url)"
BACKEND_URL="${BACKEND_URL%/}"

TARGET="../../apps/web/.env.lambda"
printf 'VITE_API_BASE_URL=%s\n' "$BACKEND_URL" > "$TARGET"

echo "Wrote $TARGET"
echo "VITE_API_BASE_URL=$BACKEND_URL"
