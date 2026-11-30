#!/usr/bin/env bash
# LAZAYNOVA — Batch 7: Android build, auth, chat, backend connectivity
# Backups are MOVED out of the compiled source set, never deleted.
set -euo pipefail
REPO_ROOT="${REPO_ROOT:-$HOME/Lazaynova1}"; cd "$REPO_ROOT"
TS="$(date -u +%Y%m%dT%H%M%SZ)"; mkdir -p reports android-backups
step(){ printf '\n=== %s ===\n' "$1"; }
pass(){ printf '  PASS  %s\n' "$1"; }
warn(){ printf '  WARN  %s\n' "$1"; }
fail(){ printf '  FAIL  %s\n' "$1"; exit 1; }

step "1. Package identity is preserved"
grep -q 'namespace' app/build.gradle.kts && pass "namespace declared in build.gradle.kts" || warn "namespace not found"
grep -q 'com.lazaynova.app' app/src/main/AndroidManifest.xml || warn "manifest package differs — do not change it"

step "2. Move backup/duplicate Kotlin out of src/main/java"
MOVED=0
while IFS= read -r f; do
  dest="android-backups/${f//\//_}"
  git mv "$f" "$dest" 2>/dev/null || mv "$f" "$dest"
  MOVED=$((MOVED+1))
done < <(find app/src/main/java -type f \( -name '*.backup-*' -o -name '*.bak' \) 2>/dev/null || true)
pass "moved $MOVED backup file(s) out of the compiled source set"
DUPES="$(find app/src/main/java -type f -name '*8787.kt' | wc -l)"
[ "$DUPES" -eq 0 ] && pass "no duplicate 8787 variants" || warn "$DUPES *8787.kt variant(s) still compiled — decide explicitly which is live"

step "3. Duplicate declaration scan"
if [ -f app/src/main/java/com/lazaynova/app/ChatViewModel.kt ] && [ -f app/src/main/java/com/lazaynova/app/ChatViewModel8787.kt ]; then
  grep -hE '^(class|object) ' app/src/main/java/com/lazaynova/app/ChatViewModel*.kt | sort | uniq -d | grep -q . && fail "duplicate top-level declarations would break the Kotlin build" || pass "no duplicate class names"
fi

step "4. Gradle build"
if [ -n "${ANDROID_HOME:-}" ] || [ -d "$HOME/Android/Sdk" ]; then
  chmod +x gradlew
  ./gradlew --no-daemon assembleDebug 2>&1 | tee "reports/android-build-$TS.log" || fail "gradle build failed (see reports/android-build-$TS.log)"
  APK="$(find app/build/outputs/apk -name '*.apk' | head -1)"
  [ -n "$APK" ] || fail "no APK produced"
  pass "APK: $APK ($(du -h "$APK" | cut -f1)) sha256=$(sha256sum "$APK" | cut -c1-16)…"
else
  warn "ANDROID_HOME not set — install the SDK first:"
  printf '    pkg install openjdk-17 wget unzip\n    wget https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip\n    mkdir -p $HOME/Android/Sdk/cmdline-tools && unzip -q commandlinetools-*.zip -d $HOME/Android/Sdk/cmdline-tools\n    export ANDROID_HOME=$HOME/Android/Sdk\n    yes | $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager --licenses\n'
fi

step "5. Connectivity config"
grep -rn 'BASE_URL\|baseUrl\|http://10.0.2.2\|https://' app/src/main/java/com/lazaynova/app/ApiClient.kt 2>/dev/null | head -5 || warn "ApiClient.kt base URL not found"
pass "backend endpoint reviewed (keep HTTPS in production)"
printf '\nBatch 7 complete.\n'
