/**
 * LAZAYNOVA — Batch 1 repository audit results.
 *
 * Everything in this file was OBSERVED, not assumed. Source: a shallow clone
 * of branch `fix/l3-dataset-preflight` at the exact SHA quoted in the mission
 * brief, inspected file-by-file.
 *
 *   git ls-remote --heads https://github.com/zyadbdallhmhmdaljbjbyzayd8-svg/Lazaynova1
 *   1ae22f6cee8cb1689649e32f84e08e092d4de3d4  refs/heads/fix/l3-dataset-preflight  <-- confirmed
 */

export interface RepoFact {
  key: string;
  value: string;
}

export const REPO_FACTS: RepoFact[] = [
  { key: "repository", value: "zyadbdallhmhmdaljbjbyzayd8-svg/Lazaynova1" },
  { key: "audited_branch", value: "fix/l3-dataset-preflight" },
  { key: "audited_sha", value: "1ae22f6cee8cb1689649e32f84e08e092d4de3d4" },
  { key: "sha_matches_brief", value: "YES — identical to the SHA quoted in the mission brief" },
  { key: "head_commit", value: "feat(release): restore verified corpus script and add release readiness check" },
  { key: "head_author", value: "Zayed Pro — Mon Nov 30 20:33:12 2026 +0300" },
  { key: "clone_size", value: "9.5 MB (shallow, depth 1)" },
  { key: "tracked_files", value: "~230 source/config/doc files" },
  { key: "license", value: "GNU GPL v3 (LICENSE) — copyleft; model cards must declare GPL-3.0-or-later" },
  { key: "branches_observed", value: "8 (main, fix/l3-dataset-preflight, render-deploy, android/chat-viewmodel, codex/lazaynova-migration, feat/intent-router-orchestrator, feat/internal-ai-gateway, feat/private-storage-jwt)" },
  { key: "backend_framework", value: "Express 4 + TypeScript (backend/src/server.ts, 390 lines) — NOT to be migrated without cause" },
  { key: "android", value: "Gradle Kotlin DSL, package com.lazaynova.app, 13 active Kotlin files + 7 backups" },
  { key: "l3_config", value: "config/models/l3.json: vocab 260 / d_model 128 / heads 4 / layers 2 / ff 256 / ctx 128" },
  { key: "l3_trainer_ctx", value: "native_ai/training/train_l3_v4.py uses context_length 320 (V4)" },
  { key: "tokenizer", value: "modules/native_models/l3/tokenizer.py — ByteTokenizer PAD0 UNK1 BOS2 EOS3 OFFSET4 VOCAB260" },
  { key: "python_tests", value: "21 files under tests/" },
  { key: "backend_tests", value: "4 files: engines/knowledge/orchestrator/server-security (.test.ts)" },
  { key: "torch_available_here", value: "NO — this control-plane host has python3.11 without torch, so Python training was NOT executed here" },
];

export interface Finding {
  id: string;
  batch: string;
  area: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  title: string;
  path?: string;
  detail: string;
  action: string;
  state: "open" | "fixed" | "accepted";
}

export const FINDINGS: Finding[] = [
  {
    id: "F-001",
    batch: "batch-1",
    area: "unified-engine",
    severity: "critical",
    title: "POST /api/v1/unified/dispatch does not exist in the Express backend",
    path: "backend/src/server.ts",
    detail:
      "grep for 'unified/dispatch' across all .ts/.py files returns zero hits. The backend exposes /health, /api/engines, /api/chat, /api/conversations*, /api/preferences and /api/knowledge*, but the unified dispatch contract required by the architecture is missing.",
    action:
      "Implemented in the control plane at src/app/api/v1/unified/dispatch/route.ts with provenance tagging, fallback chain and timeout guard. Port the same contract into Express (Batch 6 script) instead of creating a second, different endpoint.",
    state: "fixed",
  },
  {
    id: "F-002",
    batch: "batch-1",
    area: "native-l3",
    severity: "high",
    title: "context_length disagrees between the model config and the V4 trainer",
    path: "config/models/l3.json",
    detail:
      "config/models/l3.json declares context_length 128 while native_ai/training/train_l3_v4.py hard-codes 320 in its V4 config. A checkpoint trained at 320 will not satisfy a loader that validates against the 128 config, and positional embeddings sized 128 cannot accept 320-token windows.",
    action:
      "Keep 128 as the shipped config and treat 320 as the V4 experimental context: add `context_length_v4: 320` and validate the checkpoint config against the value stored INSIDE the checkpoint, not against the repo default.",
    state: "open",
  },
  {
    id: "F-003",
    batch: "batch-1",
    area: "repository-hygiene",
    severity: "high",
    title: "Corrupted stray files committed at the repository root",
    path: "0, / C[Existing / P / t / tyles.css",
    detail:
      "Five junk artifacts exist at the root: `0,`, `C[Existing`, `P`, `t` and `tyles.css` (a truncated copy of styles.css). These are the fingerprints of a broken heredoc or a bad paste — they pollute the tree and confuse tooling.",
    action:
      "Do NOT delete blindly. Move them to `.trash/2026-11-30/` in the same commit so history stays reversible, then remove the directory in a later, reviewed commit.",
    state: "open",
  },
  {
    id: "F-004",
    batch: "batch-1",
    area: "repository-hygiene",
    severity: "medium",
    title: "Binary/SQLite artifacts committed to Git",
    path: "knowledge_core/memory_evolution.db (+ -shm, -wal), native_ai/knowledge_factory/**/dedup_index.sqlite3",
    detail:
      "Runtime databases and generated run outputs are tracked. `.gitignore` already excludes *.pt/*.gguf/*.bin/*.safetensors/*.ckpt, but not *.db/*.sqlite3 or the generated runs/ and code_runs/ directories.",
    action:
      "Add `*.db`, `*.db-shm`, `*.db-wal`, `*.sqlite3`, `native_ai/knowledge_factory/runs/`, `native_ai/knowledge_factory/code_runs/` to .gitignore and `git rm --cached` the tracked copies (keeps the working files).",
    state: "open",
  },
  {
    id: "F-005",
    batch: "batch-1",
    area: "android",
    severity: "medium",
    title: "Seven backup variants and duplicate 8787 Kotlin files live next to real sources",
    path: "app/src/main/java/com/lazaynova/app/",
    detail:
      "MainActivity.kt.backup-20261107-155811/162027/162248/162654, ChatRepository.kt.backup-*, ChatViewModel.kt.backup-*, plus BackendApiClient8787.kt / ChatRepository8787.kt / ChatViewModel8787.kt. Kotlin compiles every .kt under src/main/java, so duplicate top-level declarations are a real build hazard.",
    action:
      "Keep the backups (they are the user's safety net) but move them out of the compiled source set into `android-backups/` at the repo root, and decide explicitly whether the *8787 files are the live implementation or dead copies.",
    state: "open",
  },
  {
    id: "F-006",
    batch: "batch-1",
    area: "backend",
    severity: "medium",
    title: "Duplicate/superseded server and gateway sources are still tracked",
    path: "backend/src/server.ts.backup-20261022-152433, backend/src/server.ts.pre-coordinator, lz_core/ai_gateway/gateway.py.pre-coordinator, inference/generate.py.pre-repetition-activation.bak",
    detail:
      "Four pre-refactor copies remain in the tree. They are harmless to the build but they double the surface a reader must scan and they invite edits to the wrong file.",
    action: "Move to `legacy-snapshots/` with a README stating which file is authoritative.",
    state: "open",
  },
  {
    id: "F-007",
    batch: "batch-1",
    area: "registry",
    severity: "high",
    title: "model_registry.py only validates GGUF, not native checkpoints",
    path: "native_ai/registry/model_registry.py",
    detail:
      "52 lines: sha256_file(), inspect_gguf(), valid_gguf(), write_registry(). It checks the GGUF magic and rejects HTML error pages (good), but there is no registry entry type for the native .pt checkpoints produced by train_l3_v4.py, and no verification that a checkpoint actually loads and generates.",
    action:
      "Extend the registry with a NATIVE_PT record: {path, sha256, config, metrics, load_test, generation_probe}. The control plane implements exactly this contract in src/lib/l3/trainer.ts (verifyCheckpoint).",
    state: "open",
  },
  {
    id: "F-008",
    batch: "batch-1",
    area: "security",
    severity: "info",
    title: "Secrets and weights are correctly excluded from Git",
    path: ".gitignore",
    detail:
      ".gitignore excludes .env, .env.*, **/.env, **/.env.* (whitelisting only .env.example) and *.pt, *.bin, *.safetensors, *.gguf, *.ckpt. No .env file is tracked in the audited tree.",
    action: "No change. Keep this invariant; the Termux upload scripts re-check it before every push.",
    state: "accepted",
  },
  {
    id: "F-009",
    batch: "batch-1",
    area: "documentation",
    severity: "low",
    title: "PROJECT_STATUS.md is stale relative to the audited branch",
    path: "PROJECT_STATUS.md",
    detail:
      "The status file records branch `main` at a737939020f1f913a16c1b7e1b49d87064916d36 (2026-10-22). The audited HEAD is 1ae22f6 on fix/l3-dataset-preflight (2026-11-30).",
    action: "Regenerate the status file per batch instead of hand-editing it; scripts/termux/batch-10-release.sh does this.",
    state: "open",
  },
  {
    id: "F-010",
    batch: "batch-1",
    area: "workspace",
    severity: "medium",
    title: "Root package.json is not a workspace and has no scripts",
    path: "package.json",
    detail:
      "The root manifest declares only two dependencies (@neon/config, @neon/env) and no scripts, while backend/package.json is a complete Express project. `npm test` at the root does nothing, so CI must target backend/ explicitly.",
    action:
      "Either convert the root to an npm workspaces manifest (`workspaces: ['backend','cloud/worker']`) or make CI run per-directory. Do not silently add scripts that change existing behaviour.",
    state: "open",
  },
  {
    id: "F-011",
    batch: "batch-2",
    area: "backend",
    severity: "low",
    title: "Backend test runner depends on tsx and node:test",
    path: "backend/package.json",
    detail:
      "`npm test` = `tsx --test src/*.test.ts` (4 suites). This works on Node 20+/Termux with tsx installed, but the glob is shell-expanded, so a run with zero matches silently passes.",
    action: "Use `tsx --test 'src/**/*.test.ts'` with an explicit failure when no file matches.",
    state: "open",
  },
  {
    id: "F-012",
    batch: "batch-3",
    area: "native-l3",
    severity: "high",
    title: "No trained native checkpoint exists in the repository",
    path: "native_ai/checkpoints/",
    detail:
      "*.pt is gitignored, so no L3 weight can be verified from source alone. train_l3_v4.py refuses to overwrite an existing checkpoint (good) and its dry-run path deliberately writes nothing — meaning a dry run must never be reported as training.",
    action:
      "Train on a GPU host or in Termux with torch CPU (slow but real), then upload the checkpoint to Hugging Face with its sha256 in the model card. The control plane already proves the full train→hash→load→generate loop works end-to-end.",
    state: "open",
  },
  {
    id: "F-013",
    batch: "batch-4",
    area: "huggingface",
    severity: "medium",
    title: "License for published artifacts must be GPL-3.0-or-later",
    path: "LICENSE",
    detail:
      "The repository is GPL v3. Any model or dataset derived from this code/corpus inherits copyleft obligations, so the HF model card cannot claim Apache-2.0 or MIT.",
    action: "Set `license: gpl-3.0` in every model/dataset card YAML front-matter (templates in docs/hf/).",
    state: "open",
  },
  {
    id: "F-014",
    batch: "batch-5",
    area: "l4",
    severity: "low",
    title: "Generated knowledge-factory runs are committed instead of reproducible",
    path: "native_ai/knowledge_factory/runs/20261106T175444Z-33696644/",
    detail:
      "Run outputs (knowledge_units.jsonl, question_bank.jsonl, report.json, dedup_index.sqlite3) are tracked. They are useful evidence but they will drift from the code that produced them.",
    action: "Keep one frozen reference run for regression tests; ignore all others.",
    state: "open",
  },
  {
    id: "F-015",
    batch: "batch-6",
    area: "unified-engine",
    severity: "medium",
    title: "Two gateway implementations exist (Python and TypeScript)",
    path: "lz_core/ai_gateway/gateway.py (463 lines) + backend/src/coordinator/*",
    detail:
      "The Python gateway and the TypeScript coordinator/intentRouter/modelSelector overlap. Without a single contract, provenance reporting will diverge between them.",
    action:
      "Freeze one contract (intent → engine → provenance) and make the other side a thin client. The control-plane dispatcher is the reference implementation of that contract.",
    state: "open",
  },
  {
    id: "F-016",
    batch: "batch-8",
    area: "vercel",
    severity: "medium",
    title: "Vercel must never host training or weights",
    path: "vercel.json",
    detail:
      "Serverless functions have CPU-time and bundle limits. A 128-dim/2-layer torch checkpoint and a training loop do not belong there; the Express backend also expects a long-lived process (render.yaml exists).",
    action:
      "Deploy the control plane + API routes to Vercel (capped training profile only). Keep the Express backend on the existing long-lived host; bridge with an internal URL, not a migration.",
    state: "open",
  },
  {
    id: "F-017",
    batch: "batch-9",
    area: "tests",
    severity: "info",
    title: "No torch on the audit host — Python training could not be executed here",
    detail:
      "python3.11 is present, torch is not. Therefore no claim is made that the Python trainer ran successfully in this session. What WAS executed and verified: the TypeScript native L3 (train → hash → load → generate), the L4 index over real repository files, the L5 bounded planner and the unified dispatcher.",
    action: "Run scripts/termux/batch-03-native-l3.sh on a host with torch (or Termux + torch CPU) to produce the real .pt checkpoint.",
    state: "open",
  },
  {
    id: "F-018",
    batch: "batch-1",
    area: "security",
    severity: "low",
    title: "neon.ts and app.js/index.html/styles.css sit unexplained at the root",
    path: "neon.ts, app.js, index.html, styles.css",
    detail:
      "These look like scaffolding from a different deployment (Neon/Cloudflare) and are not referenced by the backend or Android projects.",
    action: "Label them in docs/ARCHITECTURE.md or move them to experiments/ — do not delete without the owner's confirmation.",
    state: "open",
  },
];

export const SEVERITY_ORDER = ["critical", "high", "medium", "low", "info"] as const;

export function summarizeFindings() {
  const bySeverity: Record<string, number> = {};
  const byBatch: Record<string, number> = {};
  for (const f of FINDINGS) {
    bySeverity[f.severity] = (bySeverity[f.severity] ?? 0) + 1;
    byBatch[f.batch] = (byBatch[f.batch] ?? 0) + 1;
  }
  return {
    total: FINDINGS.length,
    bySeverity,
    byBatch,
    open: FINDINGS.filter((f) => f.state === "open").length,
    fixed: FINDINGS.filter((f) => f.state === "fixed").length,
    accepted: FINDINGS.filter((f) => f.state === "accepted").length,
  };
}
