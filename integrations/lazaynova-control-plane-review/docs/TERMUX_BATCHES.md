# LAZAYNOVA — Termux batch delivery

Prerequisites (once):

```bash
pkg update -y
pkg install -y git python nodejs-lts curl openssh
pip install --upgrade pip
git clone --depth 50 --branch fix/l3-dataset-preflight \
  https://github.com/zyadbdallhmhmdaljbjbyzayd8-svg/Lazaynova1 ~/Lazaynova1
cd ~/Lazaynova1
git log -1 --format='%H %s'   # must start with 1ae22f6cee8cb1689649e32f84e08e092d4de3d4
```

Then run the batches **in order**, one at a time. Each script prints PASS/WARN/FAIL
per stage and exits non-zero on a real failure. Never run two batches at once.

| # | Script | Purpose | Blocking gate |
|---|--------|---------|---------------|
| 1 | `scripts/termux/batch-01-audit.sh` | audit + safe quarantine + gitignore hardening | no secrets in tracked files |
| 2 | `scripts/termux/batch-02-backend.sh` | npm ci, tsc build, tests, /health probe | build + tests pass |
| 3 | `scripts/termux/batch-03-native-l3.sh` | dataset, preflight, dry run, training, verify | checkpoint hash + load |
| 4 | `scripts/termux/batch-04-huggingface.sh` | HF repos + cards + weight upload | card license = gpl-3.0 |
| 5 | `scripts/termux/batch-05-l4-l5.sh` | L4 index/tests, L5 bounded research | node_modules excluded |
| 6 | `scripts/termux/batch-06-unified-engine.sh` | add /api/v1/unified/dispatch to Express | dispatch + refusal probe |
| 7 | `scripts/termux/batch-07-android.sh` | move backups out of src, gradle build | APK produced |
| 8 | `scripts/termux/batch-08-vercel.sh` | vercel.json, env names, preview deploy | preview /api/health |
| 9 | `scripts/termux/batch-09-integration.sh` | all test suites + secret/weight scans | zero failures |
| 10 | `scripts/termux/batch-10-release.sh` | status, checklist, git status/diff, score | push only with `--push` |

## Safety contract (enforced by the scripts)
- No `git reset --hard`, no `git clean -fd`, no `rm -rf` of sources.
- Backups are **moved**, never deleted (`.trash/<ts>/`, `android-backups/`, `*.batch6-backup-<ts>`).
- `main` is never modified; work stays on `fix/l3-dataset-preflight`.
- No token, password or `.env` content is ever printed. `huggingface-cli login` and
  `vercel login` are interactive.
- Nothing is pushed or promoted to production without an explicit flag/approval.

## Upload commands (per target)
```bash
# GitHub (code only — never weights)
git status --short && git diff --stat
git add <intended paths only>
git commit -m "feat(batch): <what changed and why>"
git push origin fix/l3-dataset-preflight

# Hugging Face model hub (weights + cards)
huggingface-cli upload <user>/LAZAYNOVA-L3 hf/LAZAYNOVA-L3 --repo-type model

# Hugging Face dataset hub
huggingface-cli upload <user>/LAZAYNOVA-Datasets native_ai/datasets --repo-type dataset --include "*.jsonl"

# Vercel (preview only)
vercel deploy --yes
# production requires explicit approval:
# vercel deploy --prod
```
