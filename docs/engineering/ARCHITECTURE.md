# LAZAYNOVA — Target System Architecture

## Logical Layout
- `apps/android`: Native Kotlin + Jetpack Compose Android client (`com.zayedai.lazaynova`) with Arabic RTL / English support, secure token storage, and resilient offline/retry handling.
- `backend`: Stateless Node.js/TypeScript Express API handling authentication, sessions, user/project/knowledge/document CRUD, rate limiting, and request validation.
- `services/ai-gateway`: Unified model & engine gateway handling engine selection, health checks, timeouts, cancellation, token caps, streaming, quotas, and safe audit logging.
- `services/inference`: Model execution services (isolated from stateless API workers).
- `services/workers`: Background job workers for file indexing, text extraction, document processing, long searches, and training/evaluation tasks.
- `packages/contracts`: Shared TypeScript/API contracts and validation schemas where beneficial.
- `native_ai`: Native model architecture, tokenizer, trainer, dataset pipeline, checkpoints, evaluation, and model registry.
- `data`: Documented datasets and manifests (no secrets or large raw weights in Git).
- `infra`: Docker, deployment manifests, observability, reverse proxy/TLS, and backup/restore scripts.
- `docs`: Architecture, baseline audit, roadmap, API inventory, model ownership, and runbooks.

## Capacity Separation Targets (Test & Design Targets, Not Current Claims)
- **Registered Accounts:** 300,000 initial target.
- **Concurrent Users:** 1,000 initial load-test target (stepped: `10`, `50`, `100`, `250`, `500`, `1,000`).
- **API Requests / sec:** Measured per endpoint under load testing.
- **Concurrent AI Jobs:** Bounded by worker concurrency and gateway quotas.
- **Inference Tokens / sec:** Measured on inference hardware per model/engine.

## Key Architectural Principles
- **Stateless API Nodes:** Session/token state lives in PostgreSQL/Redis; rate limits use shared Redis keys rather than per-process maps.
- **Strict Tenant Isolation:** Every query and job enforces owner scoping (`user_id` derived from authenticated session, never from request body).
- **Liveness vs. Readiness:** `GET /health` checks process liveness; `GET /ready` checks PostgreSQL, Redis, and required engine availability.
- **Sandboxed Code Execution:** User code/projects never run unsandboxed inside the main `backend` process or with host/system secrets exposed.
- **Incremental Migration:** Preserve existing routes and Android compatibility; move files only when solving a concrete structural problem.
