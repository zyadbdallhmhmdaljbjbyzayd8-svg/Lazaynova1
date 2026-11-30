#!/usr/bin/env bash
set -Eeuo pipefail

REPO_ROOT="${1:-.}"
cd "$REPO_ROOT"

test -f native_ai/training/train_l3_v4.py
test -f native_ai/datasets/build_v3_dataset.py
test -f scripts/build_verified_training_corpus.py

python -m py_compile scripts/build_verified_training_corpus.py native_ai/training/train_l3_v4.py
python scripts/build_verified_training_corpus.py --repo-root "$REPO_ROOT" --output data/verified_training_samples.jsonl
test -s data/verified_training_samples.jsonl

echo "TRAINING_PIPELINE_VERIFIED=PASS"
