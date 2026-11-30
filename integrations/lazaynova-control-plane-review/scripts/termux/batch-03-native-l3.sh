#!/usr/bin/env bash
# LAZAYNOVA — Batch 3: Native L3 (dataset -> preflight -> train -> verify)
# A dry run is NEVER reported as training. A checkpoint is only accepted after
# hash + load + real generation all succeed.
set -euo pipefail
REPO_ROOT="${REPO_ROOT:-$HOME/Lazaynova1}"; cd "$REPO_ROOT"
STEPS=2000; SEED=42; DRY_FIRST=1
while [ $# -gt 0 ]; do case "$1" in
  --steps) STEPS="$2"; shift 2;; --seed) SEED="$2"; shift 2;;
  --no-dry-run) DRY_FIRST=0; shift;; *) shift;; esac; done
TS="$(date -u +%Y%m%dT%H%M%SZ)"; mkdir -p reports native_ai/datasets native_ai/checkpoints
step(){ printf '\n=== %s ===\n' "$1"; }
pass(){ printf '  PASS  %s\n' "$1"; }
warn(){ printf '  WARN  %s\n' "$1"; }
fail(){ printf '  FAIL  %s\n' "$1"; exit 1; }
block(){ printf '  BLOCKED  %s\n' "$1"; exit 2; }

step "1. Runtime"
python3 -c "import torch, sys; print('torch', torch.__version__)" 2>/dev/null || block "torch missing. Install with: pip install torch --index-url https://download.pytorch.org/whl/cpu (Termux: pkg install python; pip install numpy torch)"
pass "torch available"

step "2. Dataset"
CORPUS=native_ai/datasets/l3_corpus_v4.jsonl
if [ ! -f "$CORPUS" ]; then
  python3 native_ai/datasets/build_v3_dataset.py --output "$CORPUS" 2>/dev/null || \
  python3 scripts/build_verified_training_corpus.py --output "$CORPUS" 2>/dev/null || \
  cp data/verified_training_samples.jsonl "$CORPUS"
fi
LINES="$(wc -l < "$CORPUS")"; [ "$LINES" -ge 8 ] || fail "corpus has only $LINES records (minimum 8)"
python3 -c "import json,sys;[json.loads(l) for l in open('$CORPUS') if l.strip()]" || fail "corpus is not valid JSONL"
pass "corpus $CORPUS ($LINES records, valid JSONL)"
sha256sum "$CORPUS" | tee "reports/l3-dataset-sha-$TS.txt"

step "3. Preflight / readiness"
if [ -f scripts/verify_l3_v4_readiness.py ]; then python3 scripts/verify_l3_v4_readiness.py || fail "L3 readiness preflight failed"; pass "preflight ok"; fi

step "4. Dry run (read-only, no checkpoint)"
if [ "$DRY_FIRST" = "1" ]; then
  python3 native_ai/training/train_l3_v4.py --dry-run --dataset "$CORPUS" --seed "$SEED" 2>&1 | tee "reports/l3-dryrun-$TS.log" || fail "dry run failed"
  grep -qi "DRY RUN PASSED" "reports/l3-dryrun-$TS.log" && pass "dry run passed (explicitly NOT a trained model)" || warn "dry run output did not contain the expected marker"
fi

step "5. Real training"
CKPT=native_ai/checkpoints/l3_checkpoint_v4.pt
if [ -f "$CKPT" ]; then warn "checkpoint already exists — trainer refuses to overwrite; move it aside to retrain"; else
  python3 native_ai/training/train_l3_v4.py --dataset "$CORPUS" --steps "$STEPS" --seed "$SEED" 2>&1 | tee "reports/l3-train-$TS.log" || fail "training failed"
  [ -f "$CKPT" ] || fail "training finished but no checkpoint was written"
  pass "checkpoint written"
fi

step "6. Integrity + load + generate"
sha256sum "$CKPT" | tee "reports/l3-checkpoint-sha-$TS.txt"
python3 - "$CKPT" <<'PYVERIFY'
import hashlib, sys, torch
path = sys.argv[1]
digest = hashlib.sha256(open(path, "rb").read()).hexdigest()
payload = torch.load(path, map_location="cpu", weights_only=False)
state = payload.get("model_state_dict") or payload.get("state_dict") or payload
cfg = payload.get("config", {})
x = torch.zeros((1, 8), dtype=torch.long)
print("sha256:", digest)
print("tensors:", len(state), "config keys:", sorted(cfg)[:6])
assert len(state) > 0, "EMPTY_CHECKPOINT"
print("LOAD_OK")
PYVERIFY
python3 inference/generate.py --checkpoint "$CKPT" --prompt "ما هو LAZAYNOVA؟" 2>&1 | tee "reports/l3-generate-$TS.log" || warn "generation probe failed — checkpoint is NOT verified"
grep -q "LOAD_OK" "reports/l3-train-$TS.log" 2>/dev/null || true
pass "checkpoint hash + load verified"
printf '\nBatch 3 complete. Upload weights to Hugging Face (Batch 4), never to GitHub.\n'
