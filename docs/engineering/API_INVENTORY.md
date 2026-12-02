# LAZAYNOVA — API Inventory

## 1. Authentication Endpoints (`backend/src/auth.ts`)
| Method | Path | Auth | Request | Success Response | Errors | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/google` | Public | `{ idToken: string }` | `200`: `{ accessToken, refreshToken, expiresIn: 900, user }` | `400`, `401`, `500`, `503` | Verifies Google ID token (`audience`, `email_verified`). |
| `POST` | `/api/auth/refresh` | Public (Refresh Token) | `{ refreshToken: string }` | `200`: `{ accessToken, refreshToken, expiresIn: 900 }` | `400`, `401`, `500`, `503` | Rotates 30-day SHA-256 refresh token in transaction. |
| `POST` | `/api/auth/logout` | Public (Refresh Token) | `{ refreshToken: string }` | `200`: `{ success: true }` | `400`, `500`, `503` | Marks matching `refresh_sessions` row revoked. |
| `GET` | `/api/auth/me` | Required (`Bearer`) | None | `200`: `{ user }` | `401`, `404`, `500`, `503` | Returns profile for `res.locals.userId`. |

## 2. Conversations, Chat & Preferences (`backend/src/server.ts`)
| Method | Path | Auth | Request | Success Response | Errors | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/conversations/:id/messages` | Required | Param `id` | `200`: `{ conversation, messages }` | `401`, `404`, `500` | Owner-scoped by `userId`. |
| `DELETE` | `/api/conversations/:id` | Required | Param `id` | `200`: `{ success: true }` | `401`, `404`, `500` | Archives conversation for `userId`. |
| `POST` | `/api/chat` | Required | `{ message (<=50000), engineId?, useOrchestrator?, maxTokens (1..96), conversationId? }` | `200`: `{ response, conversationId, userMessage, assistantMessage, metadata }` | `400`, `401`, `404`, `413`, `502` | Routes across `orchestrator`, `coordinatorService`, or `engineManager`. |
| `GET` | `/api/preferences` | Required | None | `200`: `{ preferences }` | `401`, `500` | Owner-scoped. |
| `PUT` | `/api/preferences` | Required | `{ theme?, language?, settings? (<=20000 JSON chars) }` | `200`: `{ preferences }` | `400`, `401`, `413`, `500` | Owner-scoped. |

## 3. Knowledge Endpoints (`server.ts` & `knowledge-routes.ts`)
| Method | Path | Auth | Request | Success Response | Errors | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/knowledge` & `/documents` | Required | None | `200`: `{ documents }` | `401`, `500` | Owner-scoped, limit 100. |
| `POST` | `/api/knowledge/add` | Required | `{ title, content }` | `201`: `{ success: true, document }` | `400`, `401`, `500` | Direct route in `server.ts`. |
| `POST` | `/index` (knowledgeRouter) | Required | `{ title (1..200), text (1..500000), source? (<=500) }` | `201`: `{ ok: true, documentId, document }` | `400`, `401` | Zod-validated route. |
| `POST` | `/api/knowledge/search` & `/search` | Required | `{ query (1..12000), limit? (1..10) }` | `200`: `{ results }` | `400`, `401`, `500` | Owner-scoped search. |
| `DELETE` | `/api/knowledge/:id` & `/documents/:id` | Required | Param `id` | `200`: `{ success: true }` / `{ ok: true, deleted: true }` | `400`, `401`, `404`, `500` | Owner-scoped delete. |
| `POST` | `/reason` (knowledgeRouter) | Required | `{ question (1..12000) }` | `200`: `ReasoningResult` | `400`, `401`, `502` | Calls `runReasoning(question, userId)`. |
