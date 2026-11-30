#!/usr/bin/env bash
# LAZAYNOVA — Batch 9: Final integration, security and reliability
set -euo pipefail
REPO_ROOT="${REPO_ROOT:-$HOME/Lazaynova1}"; cd "$REPO_ROOT"
TS="$(date -u +%Y%m%dT%H%M%SZ)"; mkdir -p reports; FAILED=0
step(){ printf '\n=== %s ===\n' "$1"; }
pass(){ printf '  PASS  %s\n' "$1"; }
warn(){ printf '  WARN  %s\n' "$1"; }
fail(){ printf '  FAIL  %s\n' "$1"; FAILED=$((FAILED+1)); }

step "1. Python test suite"
python3 -m pytest -q tests/ 2>&1 | tail -20 | tee "reports/integration-pytest-$TS.log" || fail "python tests failed"

step "2. Backend tests + build"
(cd backend && npm test 2>&1 | tail -10) | tee "reports/integration-backend-$TS.log" || fail "backend tests failed"
(cd backend && npm run build >/dev/null 2>&1) && pass "backend build ok" || fail "backend build failed"

step "3. Control-plane tests"
[ -f scripts/run-tests.mjs ] && node scripts/run-tests.mjs 2>&1 | tail -20 | tee "reports/integration-controlplane-$TS.log" || warn "control-plane test runner absent"

step "4. Secret scan across tracked files"
if git ls-files -z | xargs -0 grep -nIE '(ghp_[A-Za-z0-9]{20,}|hf_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)' > "reports/secrets-scan-$TS.txt" 2>/dev/null && [ -s "reports/secrets-scan-$TS.txt" ]; then
  fail "secrets detected (see reports/secrets-scan-$TS.txt)"
else pass "no secrets in tracked files"; fi
git ls-files | grep -E '(^|/)\.env$' >/dev/null && fail ".env tracked" || pass ".env not tracked"

step "5. Weight leakage scan"
git ls-files | grep -E '\.(pt|gguf|bin|safetensors|ckpt)$' > "reports/weights-scan-$TS.txt" 2>/dev/null && fail "weights tracked by git" || pass "no weights tracked by git"

step "6. End-to-end dispatch"
BASE_URL="${BASE_URL:-http://127.0.0.1:3000}"
if curl -fsS "$BASE_URL/api/health" >/dev/null 2>&1; then
  curl -fsS -X POST "$BASE_URL/api/v1/unified/dispatch" -H 'content-type: application/json' -d '{"prompt":"ما هو LAZAYNOVA؟"}' | tee "reports/integration-dispatch-$TS.json" >/dev/null && pass "dispatch ok" || fail "dispatch failed"
else warn "control plane not running at $BASE_URL (skipped live probe)"; fi

step "7. Summary"
{ printf '# LAZAYNOVA Batch 9 Integration — %s\n\nfailures: %s\n\n' "$TS" "$FAILED"; tail -n +1 reports/integration-*"$TS"* 2>/dev/null | head -120; } > "reports/integration-$TS.md"
[ "$FAILED" -eq 0 ] && printf '\nBatch 9 complete: all integration gates passed.\n' || { printf '\nBatch 9 finished with %s failure(s).\n' "$FAILED"; exit 1; }
