#!/usr/bin/env bash
set -Eeuo pipefail

REPO_ROOT="${1:-.}"
cd "$REPO_ROOT"

test -f data/verified_training_samples.jsonl
test -f .github/workflows/lazaynova-training-and-eval.yml
test -f scripts/verify_training_pipeline.sh
test -f scripts/verify_integration_readiness.sh
test -f scripts/verify_security_readiness.sh

if git ls-files | grep -E '\.(pt|pth|bin|safetensors|gguf|ckpt)$|^\.env$'; then
  echo "ERROR: Tracked weight or .env file found before release check" >&2
  exit 1
fi

echo "RELEASE_ARTIFACTS_CHECK=PASS"
echo "RELEASE_READINESS=PASS"
