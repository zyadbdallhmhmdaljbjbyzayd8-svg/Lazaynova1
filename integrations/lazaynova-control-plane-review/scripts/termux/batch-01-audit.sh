#!/usr/bin/env bash
# LAZAYNOVA — Batch 1: Repository Audit & Repair
# Non-destructive: quarantines corrupted files instead of deleting them.
set -euo pipefail
REPO_ROOT="${REPO_ROOT:-$HOME/Lazaynova1}"
BRANCH="${BRANCH:-fix/l3-dataset-preflight}"
TS="$(date -u +%Y%m%dT%H%M%SZ)"
cd "$REPO_ROOT"
step(){ printf '\n=== %s ===\n' "$1"; }
pass(){ printf '  PASS  %s\n' "$1"; }
warn(){ printf '  WARN  %s\n' "$1"; }
fail(){ printf '  FAIL  %s\n' "$1"; exit 1; }

step "0. Environment"
command -v git >/dev/null || fail "git not installed (pkg install git)"
command -v python3 >/dev/null || fail "python3 not installed (pkg install python)"
pass "git $(git --version | awk '{print $3}') / $(python3 -V 2>&1)"

step "1. Branch and SHA"
CURRENT_BRANCH="$(git rev-parse --abbrev-ref HEAD)"
CURRENT_SHA="$(git rev-parse HEAD)"
printf '  branch=%s sha=%s\n' "$CURRENT_BRANCH" "$CURRENT_SHA"
[ "$CURRENT_BRANCH" = "$BRANCH" ] && pass "on expected branch" || warn "on $CURRENT_BRANCH, expected $BRANCH (not switching automatically)"
[ "$(git rev-parse --abbrev-ref HEAD)" != "main" ] && pass "not on main (protected)" || fail "refusing to modify main"

step "2. Backup of the working tree (metadata only, no node_modules)"
mkdir -p reports .trash/"$TS"
git ls-files > reports/tracked-files-"$TS".txt
pass "$(wc -l < reports/tracked-files-"$TS".txt) tracked files recorded"

step "3. Quarantine corrupted root artifacts"
for junk in '0,' 'C[Existing' 'P' 't' 'tyles.css'; do
  if [ -e "$junk" ]; then
    if git ls-files --error-unmatch "$junk" >/dev/null 2>&1; then
      git mv -- "$junk" ".trash/$TS/$junk" 2>/dev/null || mv -- "$junk" ".trash/$TS/$junk"
    else
      mv -- "$junk" ".trash/$TS/$junk"
    fi
    warn "quarantined $junk -> .trash/$TS/"
  fi
done
[ -d ".trash/$TS" ] && pass "quarantine directory exists (nothing deleted)"

step "4. .gitignore hardening (append-only)"
touch .gitignore
for rule in '*.db' '*.db-shm' '*.db-wal' '*.sqlite3' '.trash/' 'native_ai/knowledge_factory/runs/' 'native_ai/knowledge_factory/code_runs/'; do
  grep -qxF "$rule" .gitignore || printf '%s\n' "$rule" >> .gitignore
done
pass ".gitignore rules ensured"

step "5. Secret scan of tracked files"
if git ls-files -z | xargs -0 grep -nIE '(ghp_[A-Za-z0-9]{20,}|hf_[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|AKIA[0-9A-Z]{16})' >/dev/null 2>&1; then
  fail "possible secret found in tracked files — fix before any push"
else
  pass "no secret patterns in tracked files"
fi
git ls-files | grep -E '(^|/)\.env$' >/dev/null 2>&1 && fail ".env is tracked — remove it from the index" || pass ".env is not tracked"

step "6. Report"
{
  printf '# LAZAYNOVA Batch 1 Audit — %s\n\n' "$TS"
  printf -- '- repository: %s\n' "$(git config --get remote.origin.url || echo local)"
  printf -- '- branch: %s\n- sha: %s\n- tracked files: %s\n' "$CURRENT_BRANCH" "$CURRENT_SHA" "$(wc -l < reports/tracked-files-"$TS".txt)"
  printf -- '- quarantined artifacts: %s\n' "$(ls -1 ".trash/$TS" 2>/dev/null | wc -l)"
  printf -- '- git status --short:\n\n```\n%s\n```\n' "$(git status --short | head -60)"
} > reports/audit-"$TS".md
pass "reports/audit-$TS.md written"
printf '\nBatch 1 complete. Next: bash scripts/termux/batch-02-backend.sh\n'
