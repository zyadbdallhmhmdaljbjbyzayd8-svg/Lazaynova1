# LAZAYNOVA — Release readiness method

`GET /api/v1/release` recomputes the score from **observed evidence only**:
database rows written by real runs, files that exist on disk, and metrics that
were measured. Creating a file never earns a point by itself.

| Section | Max | What earns the points |
|---|---|---|
| Native L3 | 20 | tokenizer parity, from-scratch fwd/bwd, preflight + stratified split, a *completed* (non-dry) run, a checkpoint verified by hash+load+generation, finite perplexity |
| L4 Code Intelligence & Search | 15 | multi-language parsing, an executed index run over real files, dependency graph with resolution reporting, ranked BM25 results, exclusion enforcement |
| L5 Research & Evolution | 10 | step+clock budget, grounded findings, dangerous-command refusal, loop detection |
| Unified Engine | 15 | registry with provenance, `/api/v1/unified/dispatch` implemented, telemetry with native tagging, fallback + timeout |
| Backend | 10 | `/health`, auth paths, Drizzle schema applied, production build artifact |
| Android | 10 | sources audited, duplicates flagged, gradle build executed (**blocked** where no SDK exists — reported as blocked, never as passing) |
| Security | 10 | `.env` ignored, weights ignored, JWT fail-closed, rate limiting + audit trail |
| Tests, CI/CD, Release | 10 | runnable suite, CI workflow, Vercel config, HF publishing kit, all 10 batch scripts |
| **Total** | **100** | |

Verdict bands: ≥90 RELEASE CANDIDATE · ≥75 PREVIEW READY · ≥50 IN PROGRESS · <50 NOT READY.

## Honesty rules
- A dry run is reported as a dry run.
- A forward pass is not called a working assistant.
- A checkpoint is `unverified` until hash + load + generation all succeed.
- A gate that cannot be executed in this environment is `blocked`, and scores 0.
- External weights are never described as LAZAYNOVA weights.
