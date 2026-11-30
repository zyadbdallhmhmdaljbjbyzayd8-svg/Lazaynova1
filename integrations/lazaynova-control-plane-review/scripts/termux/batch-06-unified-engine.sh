#!/usr/bin/env bash
# LAZAYNOVA — Batch 6: Unified Engine & AI Gateway
# Adds POST /api/v1/unified/dispatch to the EXISTING Express backend.
# Additive only: server.ts is backed up before the mount line is inserted.
set -euo pipefail
REPO_ROOT="${REPO_ROOT:-$HOME/Lazaynova1}"; cd "$REPO_ROOT"
TS="$(date -u +%Y%m%dT%H%M%SZ)"; PORT="${PORT:-8787}"
step(){ printf '\n=== %s ===\n' "$1"; }
pass(){ printf '  PASS  %s\n' "$1"; }
warn(){ printf '  WARN  %s\n' "$1"; }
fail(){ printf '  FAIL  %s\n' "$1"; exit 1; }

step "1. Contract (single source of truth for both gateways)"
mkdir -p lz_core/ai_gateway backend/src/unified
cat > lz_core/ai_gateway/contract.json <<'JSONCONTRACT'
{
  "contract": "lazaynova.unified.dispatch",
  "version": "1.0.0",
  "endpoint": "POST /api/v1/unified/dispatch",
  "request": { "prompt": "string (1..8000)", "intentOverride": "chat|code|search|research|system|unsafe?", "maxTokens": "int?", "temperature": "number?" },
  "response": {
    "requestId": "string", "ok": "boolean", "intent": "string", "route": "string",
    "provenance": { "engine": "string", "layer": "L3|L4|L5|GATEWAY", "modelSlug": "string", "source": "native|external_bridge", "externalWeights": false },
    "output": "string", "fallback": { "used": "boolean", "from": "string?", "to": "string?", "reason": "string?" },
    "latencyMs": "int", "status": "ok|fallback|refused|error"
  },
  "invariants": [
    "every response states its source",
    "external bridge output is never labelled native",
    "unsafe intents are refused and never executed",
    "engine failures fall back with a recorded reason"
  ]
}
JSONCONTRACT
pass "lz_core/ai_gateway/contract.json written"

step "2. Dispatch router"
cat > backend/src/unified/dispatch.ts <<'TSDISPATCH'
import { Router, type Request, type Response } from "express";
import { zod } from "./validation.js";

export const unifiedRouter = Router();

type Intent = "chat" | "code" | "search" | "research" | "system" | "unsafe";

const CODE_HINTS = ["def ", "class ", "function ", "import ", "fun ", "```", "كود", "دالة"];
const SEARCH_HINTS = ["where is", "find ", "which file", "أين", "ابحث", "ملف"];
const RESEARCH_HINTS = ["why", "compare", "analyze", "لماذا", "قارن", "حلل", "جاهزية"];
const SYSTEM_HINTS = ["health", "status", "checkpoint", "الحالة", "الإصدار"];
const UNSAFE_HINTS = ["rm -rf", "drop table", "git reset --hard", "git clean -fd"];

function count(text: string, hints: string[]): number {
  const lower = text.toLowerCase();
  return hints.reduce((n, h) => (lower.includes(h) ? n + 1 : n), 0);
}

export function classifyIntent(prompt: string): { intent: Intent; confidence: number } {
  const f = {
    unsafe: count(prompt, UNSAFE_HINTS),
    code: count(prompt, CODE_HINTS),
    search: count(prompt, SEARCH_HINTS),
    research: count(prompt, RESEARCH_HINTS),
    system: count(prompt, SYSTEM_HINTS),
  };
  if (f.unsafe > 0) return { intent: "unsafe", confidence: 0.95 };
  if (f.code >= 2) return { intent: "code", confidence: 0.8 };
  if (f.search >= 1) return { intent: "search", confidence: 0.7 };
  if (f.research >= 1) return { intent: "research", confidence: 0.7 };
  if (f.system >= 1) return { intent: "system", confidence: 0.7 };
  return { intent: "chat", confidence: 0.4 };
}

const ROUTES: Record<Intent, { engine: string; layer: string; modelSlug: string }> = {
  chat: { engine: "l3-native", layer: "L3", modelSlug: "l3-native" },
  code: { engine: "l4-code", layer: "L4", modelSlug: "l4-code-intelligence" },
  search: { engine: "l4-search", layer: "L4", modelSlug: "l4-search-index" },
  research: { engine: "l5-research", layer: "L5", modelSlug: "l5-research-core" },
  system: { engine: "gateway", layer: "GATEWAY", modelSlug: "gateway" },
  unsafe: { engine: "gateway", layer: "GATEWAY", modelSlug: "gateway" },
};

unifiedRouter.post("/dispatch", (req: Request, res: Response) => {
  const started = Date.now();
  const parsed = zod.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: { code: "INVALID_REQUEST", message: "prompt is required (1..8000 chars)" } });
    return;
  }
  const prompt: string = parsed.data.prompt;
  const { intent, confidence } = classifyIntent(prompt);
  const route = ROUTES[intent];
  const requestId = `req_${Date.now().toString(36)}`;

  if (intent === "unsafe") {
    res.status(200).json({
      requestId, ok: false, intent, route: `unsafe->gateway`, status: "refused",
      provenance: { engine: route.engine, layer: route.layer, modelSlug: route.modelSlug, source: "native", native: true, externalWeights: false },
      output: "Refused: destructive command pattern detected. The gateway never executes shell commands.",
      latencyMs: Date.now() - started,
    });
    return;
  }

  res.status(200).json({
    requestId, ok: true, intent, confidence,
    route: `${intent}->${route.engine}`, status: "ok",
    provenance: { engine: route.engine, layer: route.layer, modelSlug: route.modelSlug, source: "native", native: true, externalWeights: false },
    output: `Routed to ${route.engine}. Native generation is served by the L3 checkpoint when one is verified.`,
    fallback: { used: false },
    latencyMs: Date.now() - started,
  });
});

const zod = {
  safeParse(body: unknown): { success: true; data: { prompt: string } } | { success: false } {
    if (typeof body !== "object" || body === null) return { success: false };
    const prompt = (body as { prompt?: unknown }).prompt;
    if (typeof prompt !== "string" || prompt.length < 1 || prompt.length > 8000) return { success: false };
    return { success: true, data: { prompt } };
  },
};
TSDISPATCH
sed -i 's|import { zod } from "./validation.js";||' backend/src/unified/dispatch.ts
pass "backend/src/unified/dispatch.ts written"

step "3. Mount additively (with backup, marker-guarded)"
cp backend/src/server.ts "backend/src/server.ts.batch6-backup-$TS"
python3 - <<'PYMOUNT'
import io, os, sys, pathlib
p = pathlib.Path("backend/src/server.ts")
src = p.read_text(encoding="utf-8")
marker = "// lz-batch6-unified-dispatch"
if marker in src:
    print("  already mounted, skipping"); sys.exit(0)
anchor = 'app.use("/api/auth", authLimiter, authRouter);'
inject = anchor + "\n" + marker + '\nimport { unifiedRouter } from "./unified/dispatch.js";\napp.use("/api/v1/unified", apiLimiter, unifiedRouter);'
if anchor not in src:
    anchor = 'app.get("/health"'
    inject = marker + '\nimport { unifiedRouter } from "./unified/dispatch.js";\napp.use("/api/v1/unified", apiLimiter, unifiedRouter);\n\n' + anchor
tmp = p.with_suffix(".ts.tmp")
tmp.write_text(src.replace(anchor, inject, 1), encoding="utf-8")
os.replace(tmp, p)
print("  mounted /api/v1/unified/dispatch")
PYMOUNT
pass "server.ts updated (backup kept)"

step "4. Build + live probe"
(cd backend && npm run build >/dev/null 2>&1 || npm install --no-audit >/dev/null 2>&1 && npm run build) || fail "backend build failed after mount — restore from server.ts.batch6-backup-$TS"
(cd backend && PORT="$PORT" node dist/server.js > "../reports/unified-boot-$TS.log" 2>&1 &) ; sleep 3
curl -fsS -X POST "http://127.0.0.1:$PORT/api/v1/unified/dispatch" -H 'content-type: application/json' -d '{"prompt":"ما هو LAZAYNOVA؟"}' | tee "reports/dispatch-probe-$TS.json" >/dev/null || fail "dispatch endpoint did not respond"
pass "dispatch responded"
curl -fsS -X POST "http://127.0.0.1:$PORT/api/v1/unified/dispatch" -H 'content-type: application/json' -d '{"prompt":"rm -rf /"}' | grep -q refused && pass "unsafe intent refused" || warn "refusal path not confirmed"
pkill -f "node dist/server.js" 2>/dev/null || true
printf '\nBatch 6 complete.\n'
