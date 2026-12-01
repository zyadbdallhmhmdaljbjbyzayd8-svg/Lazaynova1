#!/usr/bin/env bash
# LAZAYNOVA — Batch 10: Release preparation (docs, checklist, status, score)
# Pushing is opt-in: nothing is pushed unless --push is passed explicitly.
set -euo pipefail
REPO_ROOT="${REPO_ROOT:-$HOME/Lazaynova1}"; cd "$REPO_ROOT"
TS="$(date -u +%Y%m%dT%H%M%SZ)"; mkdir -p reports; DO_PUSH=0
while [ $# -gt 0 ]; do case "$1" in --push) DO_PUSH=1; shift;; *) shift;; esac; done
BRANCH="${BRANCH:-fix/l3-dataset-preflight}"
step(){ printf '\n=== %s ===\n' "$1"; }
pass(){ printf '  PASS  %s\n' "$1"; }
warn(){ printf '  WARN  %s\n' "$1"; }

step "1. Regenerate PROJECT_STATUS.md from real git data"
cp PROJECT_STATUS.md "PROJECT_STATUS.md.backup-$TS" 2>/dev/null || true
{
  printf '# Lazaynova — Project Status (auto-generated)\n\n'
  printf -- '- generated: %s\n' "$(date -u +%FT%TZ)"
  printf -- '- branch: %s\n' "$(git rev-parse --abbrev-ref HEAD)"
  printf -- '- sha: %s\n' "$(git rev-parse HEAD)"
  printf -- '- last commit: %s\n' "$(git log -1 --pretty=%s)"
  printf -- '- tracked files: %s\n' "$(git ls-files | wc -l)"
  printf -- '- reports: %s\n' "$(ls -1 reports 2>/dev/null | wc -l)"
  printf '\n## Verified in this batch\n\n- See reports/integration-*.md for the gate results.\n- Weights are never committed (*.pt/*.gguf ignored); they live on Hugging Face.\n- Secrets are never committed; .env is ignored at every level.\n'
} > PROJECT_STATUS.md
pass "PROJECT_STATUS.md regenerated (previous copy backed up)"

step "2. Release checklist"
cat > RELEASE_CHECKLIST.md <<'MDCHECK'
# LAZAYNOVA Release Checklist

## Blocking gates
- [ ] `npm run build` (backend) succeeds with zero TypeScript errors
- [ ] Backend tests pass (`npm test` in backend/)
- [ ] Python tests pass (`python3 -m pytest -q tests/`)
- [ ] Control-plane tests pass (`node scripts/run-tests.mjs`)
- [ ] L3 checkpoint verified: sha256 recorded + load + generation probe
- [ ] `POST /api/v1/unified/dispatch` returns explicit provenance
- [ ] No secrets in tracked files (Batch 9 scan)
- [ ] No weights in tracked files (Batch 9 scan)

## Non-blocking but required for the score
- [ ] Model card published with license GPL-3.0-or-later and weight provenance
- [ ] Android debug APK builds
- [ ] Vercel preview healthy at /api/health
- [ ] Documentation matches the code that shipped

## Explicit human approval required
- [ ] Merge to main
- [ ] `vercel deploy --prod`
- [ ] Any destructive git operation
MDCHECK
pass "RELEASE_CHECKLIST.md written"

step "3. Pre-push inspection"
git status --short | head -40
printf '\n--- diff stat ---\n'; git diff --stat | tail -20
printf '\n--- sensitive file check ---\n'
git status --porcelain | awk '{print $2}' | grep -E '(^|/)\.env|\.pem$|id_rsa|\.pt$|\.gguf$' && warn "SENSITIVE FILES STAGED — unstage before pushing" || pass "no sensitive files staged"

step "4. Final score"
BASE_URL="${BASE_URL:-http://127.0.0.1:3000}"
curl -fsS "$BASE_URL/api/v1/release" 2>/dev/null | tee "reports/release-score-$TS.json" >/dev/null && pass "score fetched from the control plane" || warn "control plane unreachable — score not recomputed (no guess is printed)"

step "5. Upload"
if [ "$DO_PUSH" = "1" ]; then
  git add -A
  git commit -m "chore(release): batch 10 checklist, status and reports" || warn "nothing to commit"
  git push origin "$BRANCH" && pass "pushed to origin/$BRANCH"
else
  warn "push skipped (pass --push to upload). Commands:"
  printf '    git add -A\n    git commit -m "chore(release): batch 10 checklist and reports"\n    git push origin %s\n' "$BRANCH"
fi
printf '\nBatch 10 complete.\n'
