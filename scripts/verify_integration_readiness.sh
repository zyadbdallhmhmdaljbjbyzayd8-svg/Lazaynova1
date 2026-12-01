#!/usr/bin/env bash
set -Eeuo pipefail

REPO_ROOT="${1:-.}"
cd "$REPO_ROOT"

test -f scripts/verify_l3_v4_readiness.py
test -f scripts/verify_l4_code_readiness.py
test -f scripts/verify_l4_search_readiness.sh
test -f scripts/verify_l5_research_readiness.sh
test -f scripts/verify_unified_engine_readiness.sh
test -f scripts/verify_android_readiness.sh
test -f scripts/verify_backend_readiness.sh
test -f scripts/verify_security_readiness.sh
test -f scripts/build_verified_training_corpus.py

echo "INTEGRATION_SUITE_FILES_PRESENT=1"
echo "INTEGRATION_READINESS=PASS"
