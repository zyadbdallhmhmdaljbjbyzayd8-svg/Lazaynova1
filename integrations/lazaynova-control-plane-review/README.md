# LAZAYNOVA — Control Plane

**Native-first AI platform control plane.** This repository layer implements the
LAZAYNOVA unified engine on top of the audited project
[`zyadbdallhmhmdaljbjbyzayd8-svg/Lazaynova1`](https://github.com/zyadbdallhmhmdaljbjbyzayd8-svg/Lazaynova1)
(branch `fix/l3-dataset-preflight`, SHA `1ae22f6cee8cb1689649e32f84e08e092d4de3d4`).

What is real here (verified by `node scripts/run-tests.mjs`, 36 assertions):

- **Native L3** — a decoder-only Transformer written from scratch in TypeScript
  (matmul, LayerNorm, GELU, causal multi-head attention, Adam, hand-derived
  backward pass). The backward pass is validated against **central finite
  differences**. Tokenizer is byte-exact with
  `modules/native_models/l3/tokenizer.py` (vocab 260, PAD/UNK/BOS/EOS = 0/1/2/3).
  Training → sha256 → load → generation is a single verified loop.
- **L4 Code Intelligence & Search** — Python/TypeScript/JavaScript/Kotlin symbol
  extraction, dependency graph, BM25 retrieval with explainable scores, executed
  over **real files from the audited repository** (`public/workspace/`).
- **L5 Research & Evolution** — bounded planner (6 steps / 20 s), grounding
  requirement, dangerous-command refusal, loop detection. No shell execution.
- **Unified Engine** — `POST /api/v1/unified/dispatch` with intent
  classification, engine selection, timeout, fallback chain and per-response
  provenance (`source: native | external_bridge`). This endpoint was **missing**
  from the Express backend; `scripts/termux/batch-06-unified-engine.sh` adds it
  there additively.
- **Security** — scrypt passwords, HS256 JWT that fails closed in production,
  hashed API keys, token-bucket rate limits, payload caps, audit trail.
- **Delivery** — the 10 Termux batches as real, idempotent, non-destructive
  shell scripts served verbatim by `GET /api/v1/termux`.

## Quick start
```bash
npm ci
cp .env.example .env            # set DATABASE_URL and LZ_JWT_SECRET
npx drizzle-kit push
npm run build && npm start
curl -s localhost:3000/api/health | head -c 400
```
First run provisioning (creates the operator, seeds the registry and the Batch-1
findings, returns a JWT once):
```bash
curl -s -X POST localhost:3000/api/v1/bootstrap
```

## Tests
```bash
node scripts/run-tests.mjs      # no external test framework required
npx tsc --noEmit
npm run build
```

## Documentation
- `docs/ARCHITECTURE.md` — the architecture as built
- `docs/TERMUX_BATCHES.md` — the 10-batch delivery contract and upload commands
- `docs/RELEASE_READINESS.md` — how the 0-100 score is earned
- `docs/hf/MODEL_CARD.md`, `docs/hf/DATASET_CARD.md` — Hugging Face publishing kit
- `scripts/termux/batch-*.sh` — the executable batches

## Honesty statement
No external model weights are used, renamed or republished. The full native
`train_l3_v4.py` run requires torch and was **not** executed in this environment
(no torch on the audit host); Batch 3 provides the verified script to do it. A
dry run is never reported as training, and an unverifiable gate is reported as
`blocked` rather than `passed`.
