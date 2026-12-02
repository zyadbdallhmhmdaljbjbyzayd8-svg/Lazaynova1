#!/usr/bin/env bash
set -Eeuo pipefail

STEP_NAME="${1:-unnamed_step}"
REPO_DIR="${LAZAYNOVA_REPO_DIR:-$HOME/lazaynova-import-20261130-221539}"
cd "$REPO_DIR"

TS="$(date -u +%Y%m%dT%H%M%SZ 2>/dev/null || date +%s)"
STATE_FILE=".lazaynova_state/last_saved_step.json"

python3 - <<PY
import json
from pathlib import Path

p = Path("$STATE_FILE")
p.write_text(json.dumps({
    "step": "$STEP_NAME",
    "timestamp": "$TS",
    "status": "PASS"
}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
PY

if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git add -A
  if ! git diff --cached --quiet; then
    git commit -m "chore(auto-save): ${STEP_NAME} (${TS})" || true
  fi
fi

echo "[AUTO-SAVE OK] Step '${STEP_NAME}' saved at ${TS}"
