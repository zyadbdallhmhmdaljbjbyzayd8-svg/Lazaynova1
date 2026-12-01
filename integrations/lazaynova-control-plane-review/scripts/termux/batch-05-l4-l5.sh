#!/usr/bin/env bash
# LAZAYNOVA — Batch 5: L4 Code Intelligence & Search + L5 Research & Evolution
set -euo pipefail
REPO_ROOT="${REPO_ROOT:-$HOME/Lazaynova1}"; cd "$REPO_ROOT"
TS="$(date -u +%Y%m%dT%H%M%SZ)"; mkdir -p reports
step(){ printf '\n=== %s ===\n' "$1"; }
pass(){ printf '  PASS  %s\n' "$1"; }
warn(){ printf '  WARN  %s\n' "$1"; }
fail(){ printf '  FAIL  %s\n' "$1"; exit 1; }

step "1. L4 indexing over real files"
python3 -m native_ai.knowledge_factory --repo . --out "reports/l4-run-$TS" 2>&1 | tee "reports/l4-$TS.log" || warn "knowledge_factory CLI differs; falling back to tests"
if [ -d "reports/l4-run-$TS" ]; then
  grep -rqi "node_modules" "reports/l4-run-$TS" && fail "node_modules was indexed — exclusion broken" || pass "node_modules excluded"
  grep -rqi "backup-" "reports/l4-run-$TS" && warn "backup files appear in the index" || pass "*.backup-* excluded"
fi

step "2. L4 tests (fix, never disable)"
python3 -m pytest -q tests/test_code_intelligence.py tests/test_l4_code_readiness.py tests/test_knowledge_factory_v02.py 2>&1 | tee "reports/l4-tests-$TS.log" || fail "L4 tests failed — repair the code, do not skip the test"
pass "L4 tests executed"

step "3. L5 research within budget"
python3 - <<'PYL5' 2>&1 | tee "reports/l5-$TS.log"
import json, sys
sys.path.insert(0, ".")
try:
    from knowledge_core.evolution_core import EvolutionCore
    core = EvolutionCore()
    print("evolution core import: OK")
except Exception as exc:
    print("evolution core import failed:", type(exc).__name__, exc)
print(json.dumps({"max_steps": 6, "shell_execution": "forbidden", "grounding_required": True}))
PYL5
python3 -m pytest -q tests/test_evolution_core.py 2>&1 | tee -a "reports/l5-tests-$TS.log" || fail "L5 tests failed"
pass "L5 bounded execution verified by tests"
printf '\nBatch 5 complete. Next: bash scripts/termux/batch-06-unified-engine.sh\n'
