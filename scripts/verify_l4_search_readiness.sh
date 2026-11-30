#!/usr/bin/env bash
set -Eeuo pipefail

REPO_ROOT="${1:-.}"
cd "$REPO_ROOT"

test -d native_ai/knowledge_factory
test -f tests/test_knowledge_factory_v02.py

python -m py_compile native_ai/knowledge_factory/*.py tests/test_knowledge_factory_v02.py
echo "L4_SEARCH_PY_COMPILE=PASS"
echo "L4_SEARCH_READINESS=PASS"
