#!/usr/bin/env bash
set -Eeuo pipefail

REPO_DIR="${1:-$PWD}"
cd "$REPO_DIR"

git rev-parse --is-inside-work-tree >/dev/null

BRANCH="$(git branch --show-current)"
if [ -z "$BRANCH" ]; then
  echo "ERROR: Detached HEAD or empty branch name" >&2
  exit 1
fi

if [ "$BRANCH" = "main" ]; then
  echo "ERROR: Refusing to run audit write/test workflow directly on main" >&2
  exit 1
fi

echo "=== REPO AUDIT ==="
echo "DIR=$PWD"
echo "BRANCH=$BRANCH"
echo "HEAD=$(git rev-parse HEAD)"
echo "REMOTES:"
git remote -v || true
echo "STATUS:"
git status --short

echo "=== WORKFLOW CHECK ==="
test -f .github/workflows/native-l3-preflight.yml
echo "WORKFLOW_FILE=PRESENT"

TMP_DIR="$(mktemp -d)"
cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

export LAZAYNOVA_DATASETS_DIR="$TMP_DIR/datasets"
export PYTHONDONTWRITEBYTECODE=1
mkdir -p "$LAZAYNOVA_DATASETS_DIR"

echo "=== PYTHON SYNTAX CHECK ==="
python -m py_compile \
  native_ai/datasets/build_v3_dataset.py \
  native_ai/training/train_l3_v4.py \
  native_ai/registry/model_registry.py \
  modules/native_models/l3/model.py \
  modules/native_models/l3/tokenizer.py
echo "SYNTAX_CHECK=PASS"

echo "=== DATASET BUILD & SHA256 ==="
python native_ai/datasets/build_v3_dataset.py
DATASET_PATH="$LAZAYNOVA_DATASETS_DIR/sample_ar_v3.jsonl"
test -s "$DATASET_PATH"

ACTUAL_SHA256="$(sha256sum "$DATASET_PATH" | awk '{print $1}')"
EXPECTED_SHA256="bc63bb49f0e0c9d2037b57d5e8270f6f65f48df8c0ee14c691d45f850708aa48"
echo "ACTUAL_SHA256=$ACTUAL_SHA256"
echo "EXPECTED_SHA256=$EXPECTED_SHA256"
test "$ACTUAL_SHA256" = "$EXPECTED_SHA256"
echo "DATASET_INTEGRITY=PASS"

if python -c "import torch, pytest" 2>/dev/null; then
  echo "=== L3 PYTEST ==="
  python -m pytest -q \
    tests/test_l3_v4.py \
    tests/test_native_l3.py \
    tests/test_native_pretraining.py
  echo "L3_PYTEST=PASS"

  echo "=== L3 DRY RUN ==="
  python native_ai/training/train_l3_v4.py \
    --dry-run \
    --steps 1 \
    --batch-size 1
  echo "L3_DRY_RUN=PASS"
else
  echo "PYTEST_AND_TORCH=NOT_AVAILABLE"
fi

echo "AUDIT_SCRIPT_COMPLETED=PASS"
