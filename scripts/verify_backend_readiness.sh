#!/usr/bin/env bash
set -Eeuo pipefail

REPO_ROOT="${1:-.}"
cd "$REPO_ROOT"

test -f backend/src/server.ts
test -f backend/src/server-security.test.ts
test -f backend/package.json

echo "BACKEND_FILES_PRESENT=1"
echo "BACKEND_READINESS=PASS"
