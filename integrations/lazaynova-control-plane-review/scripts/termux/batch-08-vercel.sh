#!/usr/bin/env bash
# LAZAYNOVA — Batch 8: Vercel (PREVIEW only; production needs explicit approval)
set -euo pipefail
REPO_ROOT="${REPO_ROOT:-$HOME/Lazaynova1}"; cd "$REPO_ROOT"
TS="$(date -u +%Y%m%dT%H%M%SZ)"; mkdir -p reports
step(){ printf '\n=== %s ===\n' "$1"; }
pass(){ printf '  PASS  %s\n' "$1"; }
warn(){ printf '  WARN  %s\n' "$1"; }
fail(){ printf '  FAIL  %s\n' "$1"; exit 1; }

step "1. CLI"
command -v vercel >/dev/null || fail "npm i -g vercel"
vercel whoami >/dev/null 2>&1 || fail "run: vercel login (interactive; token is never printed)"
pass "logged in as $(vercel whoami 2>/dev/null | head -1)"

step "2. Build configuration"
if [ ! -f vercel.json ]; then
  cat > vercel.json <<'JSONVERCEL'
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "nextjs",
  "functions": { "api/**/*.ts": { "memory": 1024, "maxDuration": 60 } },
  "rewrites": [{ "source": "/health", "destination": "/api/health" }]
}
JSONVERCEL
  pass "vercel.json created"
else pass "vercel.json already present (not overwritten)"; fi

step "3. Environment variables (names only, values never printed)"
vercel env ls 2>/dev/null | sed -E 's/(=|: )[A-Za-z0-9_\-\.]{6,}/\1<redacted>/g' | tee "reports/vercel-env-$TS.txt" || warn "could not list env vars"
for required in DATABASE_URL LZ_JWT_SECRET; do
  vercel env ls 2>/dev/null | grep -q "$required" && pass "$required present" || warn "$required missing — add with: vercel env add $required"
done

step "4. Weights must not be deployed"
find . -path ./node_modules -prune -o -type f \( -name '*.pt' -o -name '*.gguf' -o -name '*.safetensors' \) -print | grep -q . && fail "model weights found in the deploy tree — move them out" || pass "no weights in the deploy tree"

step "5. Preview deployment (never --prod here)"
vercel link --yes >/dev/null 2>&1 || warn "vercel link needs an interactive selection"
URL="$(vercel deploy --yes 2>&1 | tail -1)"
printf '  preview: %s\n' "$URL" | tee "reports/vercel-preview-$TS.txt"
case "$URL" in http*) sleep 5; curl -fsS "$URL/api/health" >/dev/null && pass "preview /api/health OK" || warn "preview health check failed";; *) warn "no preview URL parsed";; esac
printf '\nBatch 8 complete. Production promotion requires your explicit approval:\n  vercel deploy --prod\n'
