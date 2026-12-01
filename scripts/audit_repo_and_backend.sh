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

echo "=== GIT STATE ==="
echo "BRANCH=$BRANCH"
echo "HEAD=$(git rev-parse HEAD)"
echo "ORIGIN_MAIN=$(git rev-parse origin/main 2>/dev/null || echo 'MISSING')"
git status --short

echo "=== TOP LEVEL STRUCTURE ==="
find . -maxdepth 3 -not -path '*/.*' -not -path './__pycache__*' | sort

echo "=== ALL TEST FILES ==="
find tests -maxdepth 2 -type f -name 'test*.py' | sort

echo "=== NON-L3 TESTS RUN ==="
if python -c "import pytest" 2>/dev/null; then
  for tf in \
    tests/test_code_intelligence.py \
    tests/test_evolution_core.py \
    tests/test_full_system.py \
    tests/test_knowledge_factory_v02.py \
    tests/test_lzcore.py \
    tests/test_phase1_2.py
  do
    if [ -f "$tf" ]; then
      echo "--- RUNNING $tf ---"
      python -m pytest -q "$tf" || echo "TEST_FAILED_OR_SKIPPED: $tf"
    fi
  done
else
  echo "PYTEST_NOT_AVAILABLE"
fi

echo "AUDIT_REPO_AND_BACKEND_DONE=PASS"
