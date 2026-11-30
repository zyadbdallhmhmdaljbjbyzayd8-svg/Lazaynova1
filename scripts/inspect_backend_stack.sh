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

echo "=== BACKEND FILES ==="
find backend -maxdepth 4 -not -path '*/node_modules*' -not -path '*/.*' | sort

echo "=== BACKEND PACKAGE.JSON ==="
cat backend/package.json

echo "=== BACKEND TSCONFIG.JSON ==="
cat backend/tsconfig.json

echo "=== RUNTIME & TYPESCRIPT CHECK ==="
node -v || true
npm -v || true
if [ -d backend/node_modules ]; then
  echo "BACKEND_NODE_MODULES=PRESENT"
else
  echo "BACKEND_NODE_MODULES=MISSING"
fi
if [ -d backend/node_modules/typescript ]; then
  echo "BACKEND_TYPESCRIPT=PRESENT"
else
  echo "BACKEND_TYPESCRIPT=MISSING"
fi
if [ -d node_modules/typescript ]; then
  echo "ROOT_TYPESCRIPT=PRESENT"
else
  echo "ROOT_TYPESCRIPT=MISSING"
fi

echo "INSPECT_BACKEND_STACK_DONE=PASS"
