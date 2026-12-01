/**
 * LAZAYNOVA L4 — Code Intelligence & Search.
 *
 * Implements the pipeline the native `knowledge_factory` performs in Python,
 * here in TypeScript so it runs inside the control plane without a Python
 * runtime:
 *
 *   walk -> language detect -> parse (symbols + imports) -> dependency graph
 *        -> index (BM25) -> query -> rank -> retrieve
 *
 * Parsing is a *documented heuristic* (regex/structure based), not a full
 * AST. Every symbol records `parseStatus` so nothing pretends to be exact.
 * Exclusions are strict: node_modules/.git/dist/.next and *.backup-* files are
 * never indexed (a real defect found in Batch 1 of the repository audit).
 */
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative, extname, sep } from "node:path";

export type Language = "python" | "typescript" | "javascript" | "kotlin" | "json" | "shell" | "markdown" | "other";
export type SymbolKind = "function" | "class" | "method" | "route" | "interface" | "const" | "test" | "config";

export interface ParsedSymbol {
  name: string;
  kind: SymbolKind;
  language: Language;
  line: number;
  signature?: string;
  doc?: string;
  deps: string[];
}

export interface IndexedFile {
  path: string;
  language: Language;
  bytes: number;
  lines: number;
  parseStatus: "ok" | "heuristic" | "skipped" | "error";
  error?: string;
  symbols: ParsedSymbol[];
  imports: string[];
}

export const EXCLUDED_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  "dist",
  "build",
  "__pycache__",
  ".gradle",
  ".idea",
  ".venv",
  "venv",
  "coverage",
]);

const EXCLUDED_FILE_PATTERNS = [
  /\.backup-/i,
  /\.bak$/i,
  /\.pre-[a-z0-9-]+$/i,
  /-shm$/,
  /-wal$/,
  /\.(png|jpg|jpeg|gif|webp|ico|jar|zip|gz|pt|bin|safetensors|gguf|ckpt|sqlite3|db|lock)$/i,
  /^package-lock\.json$/i,
];

const MAX_FILE_BYTES = 512 * 1024;

/**
 * Source snapshots shipped under `public/workspace` keep a `.txt` suffix so the
 * repository's own TypeScript compiler never tries to build vendored samples.
 * `logicalPath` restores the real name for indexing and display.
 */
export function logicalPath(path: string): string {
  return path.endsWith(".ts.txt") ? path.slice(0, -4) : path;
}

export function detectLanguage(path: string): Language {
  const ext = extname(logicalPath(path)).toLowerCase();
  if (ext === ".py") return "python";
  if (ext === ".ts" || ext === ".tsx" || ext === ".mts") return "typescript";
  if (ext === ".js" || ext === ".jsx" || ext === ".mjs") return "javascript";
  if (ext === ".kt" || ext === ".kts") return "kotlin";
  if (ext === ".json") return "json";
  if (ext === ".sh" || ext === ".bash") return "shell";
  if (ext === ".md") return "markdown";
  return "other";
}

export function isExcluded(path: string): boolean {
  const parts = path.split(sep).concat(path.split("/"));
  if (parts.some((p) => EXCLUDED_DIRS.has(p))) return true;
  const base = path.split("/").pop() ?? path;
  return EXCLUDED_FILE_PATTERNS.some((re) => re.test(base));
}

export function walk(root: string, limit = 400): string[] {
  const out: string[] = [];
  if (!existsSync(root)) return out;
  const stack: string[] = [root];
  while (stack.length && out.length < limit) {
    const dir = stack.pop() as string;
    let entries: string[];
    try {
      entries = readdirSync(dir);
    } catch {
      continue;
    }
    for (const entry of entries.sort()) {
      const full = join(dir, entry);
      const rel = relative(root, full).split(sep).join("/");
      if (isExcluded(rel)) continue;
      let st;
      try {
        st = statSync(full);
      } catch {
        continue;
      }
      if (st.isDirectory()) stack.push(full);
      else if (st.isFile() && st.size <= MAX_FILE_BYTES) out.push(rel);
    }
  }
  return out.sort();
}

const PY_FUNC = /^(\s*)(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/;
const PY_CLASS = /^(\s*)class\s+([A-Za-z_][A-Za-z0-9_]*)\s*(\(([^)]*)\))?/;
const PY_IMPORT = /^\s*(?:from\s+([A-Za-z0-9_.]+)\s+import|import\s+([A-Za-z0-9_.,\s]+))/;
const TS_FUNC = /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*(<[^>]*>)?\s*\(([^)]*)\)/;
const TS_ARROW = /^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::\s*[^=]+)?=\s*(?:async\s*)?\(([^)]*)\)\s*(?::\s*[^=]+)?=>/;
const TS_CLASS = /^(?:export\s+)?(?:abstract\s+)?(?:class|interface)\s+([A-Za-z_$][\w$]*)/;
const TS_IMPORT = /^\s*import\s+(?:type\s+)?(?:[\w*{},\s$]+from\s+)?["']([^"']+)["']/;
const KT_FUNC = /^\s*(?:override\s+|suspend\s+|private\s+|internal\s+|public\s+)*(?:fun)\s+(?:<[^>]*>\s*)?(?:[\w.]+\.)?([A-Za-z_][\w]*)\s*\(([^)]*)\)/;
const KT_CLASS = /^\s*(?:data\s+|sealed\s+|open\s+|abstract\s+)*(?:class|object|interface)\s+([A-Za-z_][\w]*)/;
const KT_IMPORT = /^\s*import\s+([\w.]+)/;

export function parseSource(path: string, content: string): IndexedFile {
  const language = detectLanguage(path);
  const lines = content.split("\n");
  const symbols: ParsedSymbol[] = [];
  const imports: string[] = [];
  let parseStatus: IndexedFile["parseStatus"] = "heuristic";

  lines.forEach((raw, idx) => {
    const line = raw.replace(/\t/g, "    ");
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("#") || trimmed.startsWith("*")) {
      if (trimmed.startsWith("///") || trimmed.startsWith("/**")) return;
      return;
    }
    const lineNo = idx + 1;

    if (language === "python") {
      const fn = PY_FUNC.exec(line);
      if (fn) {
        const indent = fn[1].length;
        symbols.push({
          name: fn[2],
          kind: indent > 0 ? "method" : fn[2].startsWith("test_") ? "test" : "function",
          language,
          line: lineNo,
          signature: trimmed,
          deps: [],
        });
        return;
      }
      const cls = PY_CLASS.exec(line);
      if (cls) {
        symbols.push({ name: cls[2], kind: "class", language, line: lineNo, signature: trimmed, deps: [] });
        return;
      }
      const imp = PY_IMPORT.exec(line);
      if (imp) {
        const mod = imp[1] ?? imp[2];
        imports.push(mod.split(",")[0].trim());
        return;
      }
    }

    if (language === "typescript" || language === "javascript") {
      const fn = TS_FUNC.exec(line);
      if (fn) {
        const isRoute = ["GET", "POST", "PUT", "PATCH", "DELETE"].includes(fn[1]);
        symbols.push({
          name: fn[1],
          kind: isRoute ? "route" : fn[1].startsWith("test") ? "test" : "function",
          language,
          line: lineNo,
          signature: trimmed,
          deps: [],
        });
        return;
      }
      const arrow = TS_ARROW.exec(line);
      if (arrow) {
        symbols.push({ name: arrow[1], kind: "const", language, line: lineNo, signature: trimmed, deps: [] });
        return;
      }
      const cls = TS_CLASS.exec(line);
      if (cls) {
        symbols.push({
          name: cls[1],
          kind: trimmed.includes("interface") ? "interface" : "class",
          language,
          line: lineNo,
          signature: trimmed,
          deps: [],
        });
        return;
      }
      const imp = TS_IMPORT.exec(line);
      if (imp) {
        imports.push(imp[1]);
        return;
      }
    }

    if (language === "kotlin") {
      const fn = KT_FUNC.exec(line);
      if (fn) {
        symbols.push({ name: fn[1], kind: "method", language, line: lineNo, signature: trimmed, deps: [] });
        return;
      }
      const cls = KT_CLASS.exec(line);
      if (cls) {
        symbols.push({ name: cls[1], kind: "class", language, line: lineNo, signature: trimmed, deps: [] });
        return;
      }
      const imp = KT_IMPORT.exec(line);
      if (imp) imports.push(imp[1]);
    }

    if (language === "json" && idx === 0) {
      symbols.push({ name: path.split("/").pop() ?? path, kind: "config", language, line: 1, signature: trimmed, deps: [] });
    }
  });

  if (language === "json" || language === "markdown") parseStatus = "ok";
  return { path, language, bytes: Buffer.byteLength(content, "utf8"), lines: lines.length, parseStatus, symbols, imports };
}

export interface DependencyEdge {
  from: string;
  to: string;
  resolved: boolean;
}

/** Resolve imports against the indexed file set to build a real graph. */
export function buildDependencyGraph(files: IndexedFile[]): { edges: DependencyEdge[]; roots: string[]; unresolved: number } {
  const known = new Set(files.map((f) => f.path));
  const stemToPath = new Map<string, string>();
  for (const f of files) {
    stemToPath.set(f.path.replace(/\.(py|ts|tsx|js|jsx|kt|kts|json|md|sh)$/, ""), f.path);
    stemToPath.set(f.path.split("/").pop()!.replace(/\.(py|ts|tsx|js|jsx|kt|kts|json|md|sh)$/, ""), f.path);
  }
  const edges: DependencyEdge[] = [];
  const referenced = new Set<string>();
  let unresolved = 0;

  for (const file of files) {
    const dir = file.path.split("/").slice(0, -1).join("/");
    for (const imp of file.imports) {
      let target: string | undefined;
      if (imp.startsWith(".")) {
        const cleaned = imp.replace(/^\.\//, "");
        const base = dir ? `${dir}/${cleaned}` : cleaned;
        // explicit grouping: a mapped stem wins, then a literal path hit
        target = stemToPath.get(base) ?? (known.has(base) ? base : undefined) ?? stemToPath.get(imp.replace(/^\.+\//, ""));
      } else {
        const dotted = imp.replace(/\./g, "/");
        target = stemToPath.get(dotted) ?? stemToPath.get(imp.split(".").pop() ?? imp);
      }
      if (target && known.has(target) && target !== file.path) {
        edges.push({ from: file.path, to: target, resolved: true });
        referenced.add(target);
      } else {
        unresolved += 1;
        edges.push({ from: file.path, to: imp, resolved: false });
      }
    }
  }
  const roots = files.map((f) => f.path).filter((p) => !referenced.has(p));
  return { edges, roots, unresolved };
}

/* ------------------------------- BM25 -------------------------------- */

export interface SearchDoc {
  id: string;
  path: string;
  name: string;
  kind: SymbolKind | "file";
  language: Language;
  line: number;
  signature?: string;
  text: string;
}

export interface Bm25Index {
  docs: SearchDoc[];
  df: Map<string, number>;
  lengths: number[];
  avgLength: number;
  terms: string[][];
}

export function tokenizeQuery(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_]+/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length > 0);
}

export function buildIndex(files: IndexedFile[]): Bm25Index {
  const docs: SearchDoc[] = [];
  for (const file of files) {
    docs.push({
      id: `file:${file.path}`,
      path: file.path,
      name: file.path.split("/").pop() ?? file.path,
      kind: "file",
      language: file.language,
      line: 1,
      text: `${file.path} ${file.language}`,
    });
    for (const sym of file.symbols) {
      docs.push({
        id: `sym:${file.path}:${sym.line}:${sym.name}`,
        path: file.path,
        name: sym.name,
        kind: sym.kind,
        language: sym.language,
        line: sym.line,
        signature: sym.signature,
        text: `${sym.name} ${sym.kind} ${sym.language} ${file.path} ${sym.signature ?? ""} ${sym.doc ?? ""}`,
      });
    }
  }
  const terms = docs.map((d) => tokenizeQuery(d.text));
  const df = new Map<string, number>();
  for (const list of terms) {
    for (const t of new Set(list)) df.set(t, (df.get(t) ?? 0) + 1);
  }
  const lengths = terms.map((t) => t.length);
  const avgLength = lengths.length ? lengths.reduce((a, b) => a + b, 0) / lengths.length : 0;
  return { docs, df, lengths, avgLength, terms };
}

export interface SearchHit {
  doc: SearchDoc;
  score: number;
  matchedTerms: string[];
  explanation: string;
}

export function searchIndex(
  index: Bm25Index,
  query: string,
  opts: { k?: number; language?: Language; kind?: string; pathContains?: string } = {},
): SearchHit[] {
  const k = Math.max(1, Math.min(opts.k ?? 10, 50));
  const qTerms = tokenizeQuery(query);
  if (qTerms.length === 0) return [];
  const k1 = 1.5;
  const b = 0.75;
  const N = index.docs.length;
  const hits: SearchHit[] = [];

  index.docs.forEach((doc, i) => {
    if (opts.language && doc.language !== opts.language) return;
    if (opts.kind && doc.kind !== opts.kind) return;
    if (opts.pathContains && !doc.path.includes(opts.pathContains)) return;
    const docTerms = index.terms[i];
    const dl = index.lengths[i] || 1;
    let score = 0;
    const matched: string[] = [];
    const freq = new Map<string, number>();
    for (const t of docTerms) freq.set(t, (freq.get(t) ?? 0) + 1);
    for (const qt of qTerms) {
      const f = freq.get(qt) ?? 0;
      if (f === 0) {
        // partial match credit (substring) keeps recall usable for camelCase
        const partial = docTerms.some((t) => t.includes(qt) || qt.includes(t));
        if (!partial) continue;
        score += 0.15;
        matched.push(`${qt}~`);
        continue;
      }
      const dfv = index.df.get(qt) ?? 1;
      const idf = Math.log(1 + (N - dfv + 0.5) / (dfv + 0.5));
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + b * (dl / (index.avgLength || 1)))));
      matched.push(qt);
    }
    // name matches are worth more than path noise
    const lowerName = doc.name.toLowerCase();
    for (const qt of qTerms) if (lowerName.includes(qt)) score *= 1.6;
    if (score > 0) {
      hits.push({
        doc,
        score: Number(score.toFixed(4)),
        matchedTerms: matched,
        explanation: `BM25(k1=1.5,b=0.75) over ${docTerms.length} terms; matched [${matched.join(", ")}]`,
      });
    }
  });

  return hits.sort((a, b) => b.score - a.score).slice(0, k);
}

export function indexWorkspace(root: string, limit = 400): { files: IndexedFile[]; skipped: number; errors: number } {
  const paths = walk(root, limit);
  const files: IndexedFile[] = [];
  let errors = 0;
  for (const rel of paths) {
    try {
      const content = readFileSync(join(root, rel), "utf8");
      files.push(parseSource(rel, content));
    } catch (err) {
      errors += 1;
      files.push({
        path: rel,
        language: detectLanguage(rel),
        bytes: 0,
        lines: 0,
        parseStatus: "error",
        error: err instanceof Error ? err.message : String(err),
        symbols: [],
        imports: [],
      });
    }
  }
  return { files, skipped: 0, errors };
}
