#!/usr/bin/env bash
set -Eeuo pipefail

REPO_DIR="${1:-$PWD}"
cd "$REPO_DIR"

git rev-parse --is-inside-work-tree >/dev/null

BRANCH="$(git branch --show-current)"
if [ -z "$BRANCH" ] || [ "$BRANCH" = "main" ]; then
  echo "ERROR: Invalid or protected branch ($BRANCH)" >&2
  exit 1
fi

echo "=== GIT STATUS ==="
echo "BRANCH=$BRANCH"
echo "HEAD=$(git rev-parse HEAD)"
git status --short

echo "=== BACKEND SERVER.TS ==="
nl -ba backend/src/server.ts

echo "=== BACKEND AUTH.TS ==="
nl -ba backend/src/auth.ts

echo "=== BACKEND TEST FILES ==="
ls -la backend/src/*.test.ts

echo "=== DISK USAGE CHECK ==="
df -h "$PWD" || true

echo "AUDIT_BACKEND_DETAILS_DONE=PASS"
