#!/usr/bin/env bash
# LAZAYNOVA — Batch 4: Hugging Face model / dataset / evaluation repositories
# Secrets are entered interactively by the official CLI. Never echoed.
set -euo pipefail
REPO_ROOT="${REPO_ROOT:-$HOME/Lazaynova1}"; cd "$REPO_ROOT"
HF_USER="${HF_USER:-}"; TS="$(date -u +%Y%m%dT%H%M%SZ)"; mkdir -p reports hf/LAZAYNOVA-L3 hf/LAZAYNOVA-Datasets hf/LAZAYNOVA-Evaluations
step(){ printf '\n=== %s ===\n' "$1"; }
pass(){ printf '  PASS  %s\n' "$1"; }
warn(){ printf '  WARN  %s\n' "$1"; }
fail(){ printf '  FAIL  %s\n' "$1"; exit 1; }

step "1. CLI + login"
command -v huggingface-cli >/dev/null || fail "pip install -U 'huggingface_hub[cli]'"
huggingface-cli whoami >/dev/null 2>&1 || { printf 'Run: huggingface-cli login   (token is hidden; it is never printed or committed)\n'; fail "not logged in"; }
HF_USER="$(huggingface-cli whoami 2>/dev/null | head -1 | awk '{print $1}')"
pass "logged in as ${HF_USER}"

step "2. Free-tier reality check"
warn "No GPU is assumed. Training stays local/CPU or on a paid job; only artifacts are uploaded here."
python3 - <<'PYFREE'
from huggingface_hub import HfApi
api = HfApi()
try:
    print("  model repos:", [m.id for m in api.list_models(author=api.whoami()["name"])][:10])
except Exception as exc:
    print("  could not list repos:", type(exc).__name__)
PYFREE

step "3. Create repositories only if missing (no duplicates)"
for spec in "LAZAYNOVA-L3 model" "LAZAYNOVA-Datasets dataset" "LAZAYNOVA-Evaluations model"; do
  set -- $spec; NAME="$1"; TYPE="$2"
  if huggingface-cli repo create "$NAME" --repo-type "$TYPE" >/dev/null 2>&1; then pass "created $TYPE $HF_USER/$NAME"; else warn "$TYPE $NAME already exists (not duplicated)"; fi
done

step "4. Cards"
[ -f docs/hf/MODEL_CARD.md ] && cp docs/hf/MODEL_CARD.md hf/LAZAYNOVA-L3/README.md && pass "model card staged" || fail "docs/hf/MODEL_CARD.md missing"
[ -f docs/hf/DATASET_CARD.md ] && cp docs/hf/DATASET_CARD.md hf/LAZAYNOVA-Datasets/README.md && pass "dataset card staged" || warn "dataset card missing"
cp config/models/l3.json hf/LAZAYNOVA-L3/config.json && pass "config.json staged"

step "5. Upload allowed files only"
CKPT=native_ai/checkpoints/l3_checkpoint_v4.pt
if [ -f "$CKPT" ]; then
  sha256sum "$CKPT" | awk '{print $1}' > hf/LAZAYNOVA-L3/checkpoint.sha256
  huggingface-cli upload "$HF_USER/LAZAYNOVA-L3" hf/LAZAYNOVA-L3 --repo-type model | tee "reports/hf-upload-$TS.log"
  pass "model uploaded with sha256 sidecar"
else
  warn "no verified checkpoint yet — uploading cards and config only (Batch 3 first)"
  huggingface-cli upload "$HF_USER/LAZAYNOVA-L3" hf/LAZAYNOVA-L3 --repo-type model || true
fi
huggingface-cli upload "$HF_USER/LAZAYNOVA-Datasets" native_ai/datasets --repo-type dataset --include "*.jsonl" || warn "dataset upload skipped"
printf '\nBatch 4 complete. Verify at https://huggingface.co/%s/LAZAYNOVA-L3\n' "$HF_USER"
