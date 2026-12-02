# LAZAYNOVA — Implementation Roadmap

## Phase 0 — Repository Discovery & Baseline (Current)
- Collect full repository snapshot in Termux without modifying files or switching off the working branch.
- Complete `BASELINE_AUDIT.md`, `ARCHITECTURE.md`, `IMPLEMENTATION_ROADMAP.md`, `API_INVENTORY.md`, and `MODEL_OWNERSHIP_AND_DATA.md`.

## Phase 1 — Security, Authentication & Access Control
- Audit Google ID token verification (`aud`, `iss`, `email_verified`), JWT expiry/claims, refresh token rotation, reuse detection, logout/session revocation, and rate limits on auth endpoints.
- Ensure no tokens/secrets are logged and `userId` is always taken from verified server session (`res.locals.userId`).
- Add automated tests proving User A cannot read, update, or delete User B's resources.

## Phase 2 — PostgreSQL Schema, Indexes & Pool Sizing
- Review all tables, foreign keys, constraints, and idempotent migrations.
- Add indexes on ownership (`user_id`), timestamps, and search paths; wrap multi-step writes in transactions.
- Size connection pools across all backend replicas plus workers and admin connections; enforce pagination and payload caps.

## Phase 3 — Redis Rate Limiting, Caching & Background Workers
- Install and wire Redis (`ioredis` / `redis`) and job queue (`bullmq` or equivalent) in `backend` and `services/workers`.
- Implement per-route rate limits (`auth`, `api`, `search`, `upload`, `inference`) returning `429` and `Retry-After`, with explicit Redis-failure behavior.
- Move heavy indexing, extraction, and long tasks to background workers with job IDs, status, retries with backoff, cancellation, and user isolation.

## Phase 4 — Unified AI Gateway & Owned Model Separation
- Standardize `GET /health` and `GET /ready`, engine selection, health checks, timeouts, cancellation, streaming, token limits, and quota enforcement.
- Separate `native_ai` owned model components from temporary external/open-source bridges; document licenses, datasets, splits, metrics, and checkpoints without committing large weights to Git.

## Phase 5 — Sandboxed Coding Workspace, Android Client & Staged Load Testing
- Isolate project execution/tests in resource-limited sandboxes with no automatic secret access.
- Align `apps/android` (`com.zayedai.lazaynova`) with real API endpoints, Arabic RTL + English, secure token storage, and offline/reconnect handling.
- Run staged load tests (`10` -> `50` -> `100` -> `250` -> `500` -> `1,000` concurrent users) using synthetic data and record RPS, p50/p95/p99, error rates, CPU/RAM, DB connections, Redis latency, queue depth, and tokens/sec.
