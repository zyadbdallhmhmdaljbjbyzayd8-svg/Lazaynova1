#!/usr/bin/env bash
set -Eeuo pipefail

REPO_ROOT="${1:-.}"
cd "$REPO_ROOT"

test -f .gitignore
test -f backend/src/server-security.test.ts

if git ls-files | grep -E '\.(pt|pth|bin|safetensors|gguf|ckpt)$|^\.env$'; then
  echo "ERROR: Tracked weight or .env file found" >&2
  exit 1
fi

echo "SECURITY_NO_TRACKED_WEIGHTS_OR_ENV=1"
echo "SECURITY_READINESS=PASS"
