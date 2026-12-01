import assert from "node:assert/strict";
const { parseSource, isExcluded, detectLanguage, buildIndex, searchIndex, buildDependencyGraph, logicalPath, walk, indexWorkspace } = globalThis.__lz.mod("l4/codeIntelligence.js");
import { join } from "node:path";

const PY = `"""doc"""\nimport os\nfrom pathlib import Path\n\nclass ByteTokenizer:\n    PAD, UNK = 0, 1\n\n    def encode(self, text):\n        return [b for b in text.encode()]\n\ndef sha256_file(path):\n    return path\n\ndef test_roundtrip():\n    assert True\n`;
const TS = `import { db } from "@/db";\nimport type { NextRequest } from "next/server";\n\nexport async function GET(req: NextRequest) {\n  return Response.json({});\n}\n\nexport interface Config { a: number }\nexport class Trainer {}\nconst helper = (x: number) => x + 1;\n`;
const KT = `package com.lazaynova.app\n\nimport android.content.Context\n\nclass SecureTokenStore(private val ctx: Context) {\n    fun save(token: String) {}\n    suspend fun read(): String? = null\n}\n`;

globalThis.__test("python symbols, methods and tests are extracted with line numbers", () => {
  const f = parseSource("modules/native_models/l3/tokenizer.py", PY);
  assert.equal(f.language, "python");
  const names = f.symbols.map((s) => s.name);
  assert.ok(names.includes("ByteTokenizer"));
  assert.ok(names.includes("encode"));
  assert.ok(names.includes("sha256_file"));
  assert.ok(names.includes("test_roundtrip"));
  const encode = f.symbols.find((s) => s.name === "encode");
  assert.equal(encode.kind, "method");
  assert.ok(encode.line > 0);
  assert.deepEqual(f.imports.sort(), ["os", "pathlib"]);
});

globalThis.__test("typescript route handlers are classified as routes", () => {
  const f = parseSource("src/app/api/health/route.ts", TS);
  const get = f.symbols.find((s) => s.name === "GET");
  assert.equal(get.kind, "route");
  assert.ok(f.symbols.some((s) => s.name === "Config" && s.kind === "interface"));
  assert.ok(f.symbols.some((s) => s.name === "Trainer" && s.kind === "class"));
  assert.ok(f.symbols.some((s) => s.name === "helper"));
});

globalThis.__test("kotlin classes and functions are extracted", () => {
  const f = parseSource("app/src/main/java/com/lazaynova/app/SecureTokenStore.kt", KT);
  assert.equal(f.language, "kotlin");
  assert.ok(f.symbols.some((s) => s.name === "SecureTokenStore" && s.kind === "class"));
  assert.ok(f.symbols.some((s) => s.name === "save"));
  assert.ok(f.imports.includes("android.content.Context"));
});

globalThis.__test("exclusions block node_modules, backups and binary weights", () => {
  for (const bad of ["node_modules/next/index.js", ".git/config", "app/build.gradle.kts.backup-20261107-162027", "knowledge_core/memory_evolution.db", "gradle/wrapper/gradle-wrapper.jar", "models/l3.pt", "models/l3.gguf", "native_ai/knowledge_factory/runs/x/dedup_index.sqlite3", "backend/src/server.ts.pre-coordinator"]) {
    assert.equal(isExcluded(bad), true, `should exclude ${bad}`);
  }
  for (const good of ["backend/src/server.ts", "modules/native_models/l3/model.py", "app/src/main/java/com/lazaynova/app/MainActivity.kt"]) {
    assert.equal(isExcluded(good), false, `should keep ${good}`);
  }
});

globalThis.__test("vendored .ts.txt snapshots resolve to the typescript language", () => {
  assert.equal(detectLanguage("public/workspace/backend/src/auth.ts.txt"), "typescript");
  assert.equal(logicalPath("public/workspace/backend/src/auth.ts.txt"), "public/workspace/backend/src/auth.ts");
});

globalThis.__test("BM25 ranks an exact symbol name above unrelated files", () => {
  const files = [parseSource("a/tokenizer.py", PY), parseSource("b/route.ts", TS), parseSource("c/store.kt", KT)];
  const index = buildIndex(files);
  const hits = searchIndex(index, "ByteTokenizer", { k: 5 });
  assert.ok(hits.length > 0);
  assert.equal(hits[0].doc.name, "ByteTokenizer");
  assert.ok(hits[0].score > hits[hits.length - 1].score);
  assert.ok(hits[0].explanation.includes("BM25"));
  const kt = searchIndex(index, "SecureTokenStore", { k: 3, language: "kotlin" });
  assert.ok(kt.every((h) => h.doc.language === "kotlin"));
});

globalThis.__test("dependency graph resolves relative imports and counts unresolved ones", () => {
  const a = parseSource("src/service.ts", 'import { db } from "./db";\nexport function run() {}\n');
  const b = parseSource("src/db.ts", "export const db = 1;\n");
  const graph = buildDependencyGraph([a, b]);
  assert.ok(graph.edges.some((e) => e.from === "src/service.ts" && e.to === "src/db.ts" && e.resolved));
  // roots are entry points: nothing imports service.ts, everything imports db.ts
  assert.ok(graph.roots.includes("src/service.ts"), `roots=${JSON.stringify(graph.roots)}`);
  assert.ok(!graph.roots.includes("src/db.ts"), "db.ts is referenced so it is not a root");
  assert.equal(graph.edges.filter((e) => e.resolved).length, 1);
});

globalThis.__test("the shipped workspace indexes real LAZAYNOVA files", () => {
  const root = join(process.cwd(), "public/workspace");
  const found = walk(root, 100);
  assert.ok(found.length >= 8, `expected real files, got ${found.length}`);
  const res = indexWorkspace(root, 100);
  assert.ok(res.files.length >= 8);
  assert.ok(res.files.reduce((n, f) => n + f.symbols.length, 0) > 20, "expected real symbols from the audited repository");
});
