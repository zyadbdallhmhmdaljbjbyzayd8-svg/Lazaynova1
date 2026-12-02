# LAZAYNOVA — Baseline Repository Audit

- **Date:** 2026-12-01
- **Repository Path:** `~/lazaynova-import-20261130-221539`
- **Status:** Baseline Updated from Repository Snapshot (`repo-snapshot.txt`)

## 1. Existing (Confirmed)
- **Authentication & Refresh Rotation (`backend/src/auth.ts`):** Verifies Google ID tokens (`audience` + `email_verified === true`), issues 15-minute `HS256` access JWTs (`jose`), and rotates 30-day SHA-256 hashed refresh tokens inside `BEGIN/COMMIT` with `FOR UPDATE OF rs`.
- **Chat & Resource Routes (`backend/src/server.ts`, `backend/src/knowledge-routes.ts`):** Implements authenticated routes for `/api/conversations`, `/api/chat`, `/api/preferences`, `/api/knowledge/*`, and knowledge router endpoints (`/documents`, `/index`, `/search`, `/delete`, `/reason`), scoping queries by `userIdFrom(res)` (`res.locals.userId`).
- **Reasoning Service (`backend/src/reasoning.ts`):** Retrieves user-scoped knowledge documents, wraps retrieved text as untrusted data, and calls an OpenAI-compatible chat completions endpoint (`LOCAL_LLM_BASE_URL`, default `http://127.0.0.1:8080/v1`) with a 90s timeout.
- **Database Migrations, Deployment & CI:** `backend/migrations/001_auth.sql`, `backend/migrations/002_user_data.sql`, `docker-compose.yml`, `render.yaml`, and workflows under `.github/workflows/` (`ci.yml`, `android-build.yml`, `lazaynova-training-and-eval.yml`, `native-l3-preflight.yml`).
- **Android Project & Backups:** `build.gradle.kts`, `app/build.gradle.kts`, `app/src/main/AndroidManifest.xml`, `ANDROID_SETUP.md`, `docs/ANDROID_LOCAL_CONNECTION.json`, and existing `.backup-*` gradle files.

## 2. Partially Implemented
- **Refresh Token Reuse Defense (`backend/src/auth.ts`):** Rotates active tokens, but does not revoke all active refresh sessions for `user_id` when an already-revoked refresh token is replayed.
- **Token Bounds Alignment:** `/api/chat` enforces `maxTokens` between `1` and `96`, whereas `reasoning.ts` uses `max_tokens: 900`.
- **Knowledge Indexing (`POST /index`):** `indexSchema` accepts optional `source` (`<= 500`), while `saveKnowledgeDocument(userId, title, text)` in the inspected snippet does not take `source`.
- **Repository Layout vs. Target Map:** Android files currently sit at root (`app/`, `build.gradle.kts`) rather than `apps/android`, and Redis/queue packages (`redis`, `ioredis`, `bullmq`, `bull`) are not installed in `backend`.

## 3. Missing
- Distributed Redis rate limiter (`429` + `Retry-After` + Redis failure policy) and shared cache.
- Background job queue and worker process for heavy indexing, extraction, and long-running tasks.
- Automated test suites (unit, integration, auth, cross-user isolation, migration, queue, gateway, and stepped `10` -> `1,000` user load tests).
- Explicit `/health` and `/ready` contract verification across services.

## 4. Bugs & Risks
- **Refresh Token Replay Risk:** Reusing a revoked refresh token only returns `401` without revoking the user's session chain.
- **In-Request Heavy Work & Non-Shared Limits:** Missing Redis/queue means rate limits and heavy tasks are not distributed across multiple backend instances.
- **Uninspected Remaining Files:** `001_auth.sql`, `002_user_data.sql`, `docker-compose.yml`, `render.yaml`, `package.json`, and `app/build.gradle.kts` need full reading before editing.

## 5. Duplicate Routes
- Knowledge routes exist both under `knowledgeRouter` (`/documents`, `/index`, `/search`, `/documents/:id`, `/reason`) and directly in `server.ts` (`/api/knowledge`, `/api/knowledge/add`, `/api/knowledge/search`, `/api/knowledge/:id`).

## 6. Disconnected or Unused Services
- Verify wiring of `orchestrator`, `coordinatorService`, `engineManager`, and `runReasoning` across `server.ts` and `backend/src/`.

## 7. Prioritized Execution Plan
1. Inspect remaining key files (`backend/package.json`, `001_auth.sql`, `002_user_data.sql`, `docker-compose.yml`, `render.yaml`, and `userData.ts`) without modifying them.
2. Harden authentication (refresh reuse revocation + JWT claims) and add cross-user isolation tests.
3. Audit/harden PostgreSQL schema, indexes, pool sizing, and pagination/payload limits.
4. Introduce Redis rate limiting and background worker queues.
5. Align AI Gateway, Android integration, and staged load tests (`10` -> `1,000`).
