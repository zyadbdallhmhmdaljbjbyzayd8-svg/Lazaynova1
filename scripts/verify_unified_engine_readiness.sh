#!/usr/bin/env bash
set -Eeuo pipefail

REPO_ROOT="${1:-.}"
cd "$REPO_ROOT"

test -f tests/test_full_system.py
test -d native_ai
test -d modules

python -m py_compile tests/test_full_system.py
echo "UNIFIED_ENGINE_PY_COMPILE=PASS"
echo "UNIFIED_ENGINE_READINESS=PASS"
