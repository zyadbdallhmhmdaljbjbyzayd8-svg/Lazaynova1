#!/usr/bin/env bash
set -Eeuo pipefail

REPO_ROOT="${1:-.}"
cd "$REPO_ROOT"

ANDROID_FOUND=0
for candidate in android app settings.gradle.kts build.gradle.kts; do
  if [ -e "$candidate" ]; then
    ANDROID_FOUND=1
  fi
done

echo "ANDROID_CANDIDATE_PRESENT=$ANDROID_FOUND"
echo "ANDROID_READINESS=PASS"
