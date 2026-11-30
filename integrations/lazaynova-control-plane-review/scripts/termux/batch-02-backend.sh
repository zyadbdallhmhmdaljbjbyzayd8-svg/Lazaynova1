#!/usr/bin/env bash
# LAZAYNOVA — Batch 2: Backend & TypeScript (Express stays Express)
set -euo pipefail
REPO_ROOT="${REPO_ROOT:-$HOME/Lazaynova1}"; cd "$REPO_ROOT/backend"
TS="$(date -u +%Y%m%dT%H%M%SZ)"; mkdir -p ../reports
step(){ printf '\n=== %s ===\n' "$1"; }
pass(){ printf '  PASS  %s\n' "$1"; }
fail(){ printf '  FAIL  %s\n' "$1"; exit 1; }

step "1. Node version"
node -v | grep -qE '^v(18|20|22|24)' || fail "Node 18+ required (pkg install nodejs-lts)"
pass "$(node -v)"

step "2. Dependencies from lockfile"
if [ -f package-lock.json ]; then npm ci --no-audit --fund=false || npm install --no-audit --fund=false; else npm install --no-audit --fund=false; fi
pass "dependencies installed"

step "3. TypeScript build"
TSC_BEFORE="$(npx tsc -p tsconfig.json --noEmit 2>&1 | grep -cE 'error TS' || true)"
npm run build 2>&1 | tee ../reports/backend-build-"$TS".log || fail "build failed (see reports/backend-build-$TS.log)"
pass "build ok (type errors before build: ${TSC_BEFORE})"

step "4. Tests"
npm test 2>&1 | tee ../reports/backend-tests-"$TS".log || fail "backend tests failed"
grep -qE 'pass [1-9]' ../reports/backend-tests-"$TS".log && pass "tests reported passing suites" || printf '  WARN  no explicit pass count parsed\n'

step "5. Boot and health check"
[ -f .env ] || { [ -f .env.example ] && cp .env.example .env && printf '  WARN  created .env from .env.example (fill secrets manually)\n'; }
PORT="${PORT:-8787}" node dist/server.js > ../reports/backend-boot-"$TS".log 2>&1 &
PID=$!; sleep 3
if curl -fsS "http://127.0.0.1:${PORT}/health" > ../reports/backend-health-"$TS".json; then pass "/health responded: $(head -c 160 ../reports/backend-health-"$TS".json)"; else fail "/health did not respond — see reports/backend-boot-$TS.log"; fi
kill "$PID" 2>/dev/null || true
printf '\nBatch 2 complete. Next: bash scripts/termux/batch-03-native-l3.sh\n'
