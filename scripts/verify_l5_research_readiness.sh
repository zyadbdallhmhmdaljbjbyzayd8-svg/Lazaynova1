#!/usr/bin/env bash
set -Eeuo pipefail

REPO_ROOT="${1:-.}"
cd "$REPO_ROOT"

test -d modules
test -d native_ai
test -f tests/test_evolution_core.py

python -m py_compile tests/test_evolution_core.py
echo "L5_RESEARCH_PY_COMPILE=PASS"
echo "L5_RESEARCH_READINESS=PASS"
