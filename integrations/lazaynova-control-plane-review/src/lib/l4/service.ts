/**
 * LAZAYNOVA L4 service — persistent code index + search over the workspace.
 */
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { l4Files, l4Runs, l4Symbols } from "@/db/schema";
import {
  Bm25Index,
  IndexedFile,
  SearchDoc,
  buildDependencyGraph,
  buildIndex,
  indexWorkspace,
  logicalPath,
  searchIndex,
} from "./codeIntelligence";
import { newId } from "@/lib/security/auth";

export const WORKSPACE_ROOT = process.cwd() + "/public/workspace";

const indexCache = new Map<string, Bm25Index>();

export interface IndexReport {
  runId: string;
  root: string;
  files: number;
  symbols: number;
  languages: Record<string, number>;
  parseStatus: Record<string, number>;
  dependencyEdges: number;
  resolvedEdges: number;
  unresolvedEdges: number;
  roots: string[];
  largestFiles: { path: string; lines: number; symbols: number }[];
  excluded: string[];
  durationMs: number;
}

export async function runIndex(opts: { root?: string; limit?: number } = {}): Promise<IndexReport> {
  const root = opts.root ?? WORKSPACE_ROOT;
  const started = Date.now();
  const { files, errors } = indexWorkspace(root, opts.limit ?? 400);
  const graph = buildDependencyGraph(files);
  const runId = newId("l4run");

  const languages: Record<string, number> = {};
  const parseStatus: Record<string, number> = {};
  let symbolCount = 0;

  await db.insert(l4Runs).values({
    id: runId,
    scope: root.replace(process.cwd(), "."),
    files: files.length,
    symbols: files.reduce((a, f) => a + f.symbols.length, 0),
    skipped: 0,
    errors,
    durationMs: Date.now() - started,
    report: {
      dependencyEdges: graph.edges.length,
      resolvedEdges: graph.edges.filter((e) => e.resolved).length,
      unresolvedEdges: graph.unresolved,
      roots: graph.roots.slice(0, 40),
      excludedRules: [
        "node_modules/.git/.next/dist/build/__pycache__/.gradle/.venv",
        "*.backup-* / *.bak / *.pre-* / binary artifacts (*.pt,*.gguf,*.jar,*.sqlite3)",
        "files > 512 KiB",
      ],
    } as unknown as Record<string, unknown>,
  });

  for (const file of files) {
    const fileId = newId("f");
    languages[file.language] = (languages[file.language] ?? 0) + 1;
    parseStatus[file.parseStatus] = (parseStatus[file.parseStatus] ?? 0) + 1;
    symbolCount += file.symbols.length;
    await db.insert(l4Files).values({
      id: fileId,
      runId,
      path: logicalPath(file.path),
      language: file.language,
      bytes: file.bytes,
      lines: file.lines,
      symbols: file.symbols.length,
      parseStatus: file.parseStatus,
      error: file.error ?? null,
    });
    if (file.symbols.length === 0) continue;
    await db.insert(l4Symbols).values(
      file.symbols.map((s) => ({
        id: newId("sym"),
        runId,
        fileId,
        path: logicalPath(file.path),
        name: s.name,
        kind: s.kind,
        language: s.language,
        line: s.line,
        signature: (s.signature ?? "").slice(0, 400),
        deps: (s.deps ?? []) as unknown as Record<string, unknown>,
        tf: s.signature ? Math.min(1, s.signature.length / 200) : 0,
      })),
    );
  }

  // keep only the three most recent runs to bound storage
  const old = await db
    .select({ id: l4Runs.id })
    .from(l4Runs)
    .orderBy(sql`${l4Runs.createdAt} DESC`)
    .offset(3);
  for (const run of old) {
    await db.delete(l4Symbols).where(sql`${l4Symbols.runId} = ${run.id}`);
    await db.delete(l4Files).where(sql`${l4Files.runId} = ${run.id}`);
    await db.delete(l4Runs).where(sql`${l4Runs.id} = ${run.id}`);
  }

  return {
    runId,
    root: root.replace(process.cwd(), "."),
    files: files.length,
    symbols: symbolCount,
    languages,
    parseStatus,
    dependencyEdges: graph.edges.length,
    resolvedEdges: graph.edges.filter((e) => e.resolved).length,
    unresolvedEdges: graph.unresolved,
    roots: graph.roots.slice(0, 25),
    largestFiles: files
      .slice()
      .sort((a, b) => b.lines - a.lines)
      .slice(0, 8)
      .map((f: IndexedFile) => ({ path: logicalPath(f.path), lines: f.lines, symbols: f.symbols.length })),
    excluded: Array.from(
      new Set(["node_modules", ".git", ".next", "dist", "build", "__pycache__", ".gradle", "*.backup-*", "*.gguf", "*.pt"]),
    ),
    durationMs: Date.now() - started,
  };
}

async function buildFromDb(runId: string): Promise<Bm25Index | null> {
  const cached = indexCache.get(runId);
  if (cached) return cached;
  const fileRows = await db.select().from(l4Files).where(sql`${l4Files.runId} = ${runId}`);
  const symbolRows = await db.select().from(l4Symbols).where(sql`${l4Symbols.runId} = ${runId}`);
  if (fileRows.length === 0) return null;
  const files: IndexedFile[] = fileRows.map((f) => ({
    path: f.path,
    language: f.language as IndexedFile["language"],
    bytes: f.bytes,
    lines: f.lines,
    parseStatus: f.parseStatus as IndexedFile["parseStatus"],
    error: f.error ?? undefined,
    imports: [],
    symbols: symbolRows
      .filter((s) => s.fileId === f.id)
      .map((s) => ({
        name: s.name,
        kind: s.kind as IndexedFile["symbols"][number]["kind"],
        language: s.language as IndexedFile["language"],
        line: s.line,
        signature: s.signature ?? undefined,
        deps: [],
      })),
  }));
  const index = buildIndex(files);
  indexCache.set(runId, index);
  return index;
}

export async function latestRun() {
  const rows = await db.select().from(l4Runs).orderBy(sql`${l4Runs.createdAt} DESC`).limit(1);
  return rows[0] ?? null;
}

export async function search(opts: {
  query: string;
  k?: number;
  language?: string;
  kind?: string;
  pathContains?: string;
}) {
  const run = await latestRun();
  if (!run) {
    return { available: false as const, reason: "NO_INDEX", guidance: "Run POST /api/v1/l4/index first." };
  }
  const index = await buildFromDb(run.id);
  if (!index) return { available: false as const, reason: "EMPTY_INDEX", runId: run.id };
  const hits = searchIndex(index, opts.query, {
    k: opts.k,
    language: opts.language as never,
    kind: opts.kind,
    pathContains: opts.pathContains,
  });
  return {
    available: true as const,
    runId: run.id,
    query: opts.query,
    totalDocs: index.docs.length,
    hits: hits.map((h) => ({
      id: h.doc.id,
      name: h.doc.name,
      path: h.doc.path,
      kind: h.doc.kind,
      language: h.doc.language,
      line: h.doc.line,
      signature: h.doc.signature ?? null,
      score: h.score,
      matchedTerms: h.matchedTerms,
      explanation: h.explanation,
    })),
  };
}

export async function stats() {
  const run = await latestRun();
  if (!run) return { available: false as const, reason: "NO_INDEX" };
  const byLanguage = await db
    .select({ language: l4Files.language, count: sql<number>`count(*)::int` })
    .from(l4Files)
    .where(sql`${l4Files.runId} = ${run.id}`)
    .groupBy(l4Files.language);
  const byKind = await db
    .select({ kind: l4Symbols.kind, count: sql<number>`count(*)::int` })
    .from(l4Symbols)
    .where(sql`${l4Symbols.runId} = ${run.id}`)
    .groupBy(l4Symbols.kind);
  return { available: true as const, run, byLanguage, byKind };
}
