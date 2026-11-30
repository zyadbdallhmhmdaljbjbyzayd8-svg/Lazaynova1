# LAZAYNOVA — Architecture (as built, not as wished)

```
LAZAYNOVA PLATFORM
│
├── Control Plane (this app: Next.js 16 + PostgreSQL + Drizzle)
│   ├── src/app/api/health                      GET  service + db + engine state
│   ├── src/app/api/v1/bootstrap                POST first-run provisioning + JWT
│   ├── src/app/api/v1/auth                     POST register | login (scrypt + HS256)
│   ├── src/app/api/v1/auth/me                  GET  principal + keys + usage
│   ├── src/app/api/v1/keys                     GET/POST API keys (sha256 stored)
│   ├── src/app/api/v1/unified/dispatch         POST the unified contract
│   ├── src/app/api/v1/engines                  GET  registry + telemetry + probe
│   ├── src/app/api/v1/models                   GET  registry + checkpoints + runs
│   ├── src/app/api/v1/l3                       GET status | POST train (dry-run aware)
│   ├── src/app/api/v1/l3/generate              POST native generation
│   ├── src/app/api/v1/l4                       GET stats | POST index
│   ├── src/app/api/v1/l4/search                POST BM25 retrieval
│   ├── src/app/api/v1/l5                       GET guardrails/runs | POST research
│   ├── src/app/api/v1/chat                     GET/POST conversations via dispatch
│   ├── src/app/api/v1/usage                    GET per-day quota usage
│   ├── src/app/api/v1/logs                     GET dispatch + security events
│   ├── src/app/api/v1/audit                    GET Batch-1 repository findings
│   ├── src/app/api/v1/release                  GET evidence-based score (0-100)
│   └── src/app/api/v1/termux[/{id}]            GET the 10 batch scripts verbatim
│
├── Native AI core (src/lib/l3 — from scratch, no ML runtime)
│   ├── tokenizer.ts   byte tokenizer, parity with modules/native_models/l3/tokenizer.py
│   ├── nn.ts          matmul, layernorm, GELU, causal MHA, Adam (hand-derived backward)
│   ├── model.ts       decoder-only transformer: forward + backward + generation
│   ├── trainer.ts     preflight, stratified split, train, eval, checkpoint, verify
│   ├── corpus.ts      seed corpus (ar+en, authored in-repo)
│   └── service.ts     registry-backed training/inference with sha256 integrity
│
├── L4 Code Intelligence (src/lib/l4)
│   walk → detect → parse (py/ts/js/kt) → dependency graph → BM25 index → rank
│
├── L5 Research & Evolution (src/lib/l5)
│   bounded planner, tool routing, grounding requirement, refusal, loop detection
│
├── Unified Engine (src/lib/engine)
│   registry (provenance per engine) → intent classifier → selection → dispatcher
│   with timeout, fallback chain and per-request source tagging
│
├── Security (src/lib/security)
│   scrypt passwords, HS256 JWT (fail-closed), hashed API keys, token-bucket rate
│   limiting, payload caps, audit trail
│
└── Repository side (unchanged, audited)
    ├── backend/            Express 4 + TypeScript (source of truth for the API host)
    ├── app/                Android Kotlin (com.lazaynova.app)
    ├── native_ai/          Python training pipeline (torch, GPU/CPU)
    ├── modules/native_models/l3   native model + tokenizer definition
    ├── lz_core/ai_gateway  Python gateway (contract.json now shared)
    └── scripts/termux/     the 10 delivery batches
```

## Native-first rule
Every artifact records `source: native | external_bridge`. The external bridge is
disabled unless `LZ_EXTERNAL_BRIDGE_URL` **and** `LZ_EXTERNAL_BRIDGE_KEY` are set,
and its output is always tagged `external_bridge`. Removing the bridge cannot
break the core, because the core never loads it.

## Data model
15 tables (`src/db/schema.ts`): users, api keys, refresh tokens, datasets, models,
checkpoints, training runs, dispatch logs, conversations, messages, daily usage,
L4 files, L4 symbols, L4 runs, L5 runs, audit events, release checks, repo findings.
