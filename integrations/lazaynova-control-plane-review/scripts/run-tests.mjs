#!/usr/bin/env node
/**
 * LAZAYNOVA control-plane test runner.
 *
 * Zero external test frameworks (works on Termux with plain Node):
 *   1. compile the dependency-free native core with tsc into .test-build
 *   2. run every tests/*.test.mjs suite with a tiny assert harness
 * Exits non-zero on the first failing suite so CI cannot pass silently.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const ROOT = process.cwd();
const OUT = join(ROOT, ".test-build");
const require = createRequire(import.meta.url);

const SOURCES = [
  "src/lib/l3/tokenizer.ts",
  "src/lib/l3/nn.ts",
  "src/lib/l3/model.ts",
  "src/lib/l3/corpus.ts",
  "src/lib/l3/trainer.ts",
  "src/lib/l4/codeIntelligence.ts",
  "src/lib/security/auth.ts",
  "src/lib/engine/registry.ts",
];

function compile() {
  if (existsSync(OUT)) rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  const args = [
    "tsc", ...SOURCES,
    "--outDir", OUT, "--module", "commonjs", "--moduleResolution", "node10",
    "--target", "es2022", "--skipLibCheck", "--strict", "--esModuleInterop",
    "--types", "node",
  ];
  const res = spawnSync("npx", args, { cwd: ROOT, encoding: "utf8" });
  if (res.status !== 0) {
    console.error("COMPILE FAILED\n" + (res.stdout || "") + (res.stderr || ""));
    process.exit(1);
  }
  console.log("compiled native core ->", OUT.replace(ROOT, "."));
}

function find(rel) {
  const direct = join(OUT, rel);
  if (existsSync(direct)) return direct;
  const stack = [OUT];
  while (stack.length) {
    const dir = stack.pop();
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (full.endsWith(rel)) return full;
    }
  }
  throw new Error(`compiled module not found: ${rel}`);
}

compile();

globalThis.__lz = {
  require,
  mod: (rel) => require(find(rel)),
};

const dir = join(ROOT, "tests");
const suites = readdirSync(dir).filter((f) => f.endsWith(".test.mjs")).sort();
let passed = 0;
let failed = 0;
const failures = [];

for (const suite of suites) {
  const name = suite.replace(/\.test\.mjs$/, "");
  const collected = [];
  globalThis.__test = (title, fn) => collected.push({ title, fn });
  try {
    await import(join(dir, suite));
  } catch (err) {
    failed += 1;
    failures.push(`${name}: import error — ${err.message}`);
    console.log(`FAIL  ${name} (import)`);
    continue;
  }
  let suiteFail = 0;
  for (const t of collected) {
    try {
      await t.fn();
      passed += 1;
      console.log(`  ok  ${name} > ${t.title}`);
    } catch (err) {
      suiteFail += 1;
      failed += 1;
      failures.push(`${name} > ${t.title}: ${err.message}`);
      console.log(`  FAIL ${name} > ${t.title}\n       ${err.message}`);
    }
  }
  if (suiteFail === 0) console.log(`PASS  ${name} (${collected.length} assertions groups)`);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failures.length) {
  console.log("\nFailures:");
  for (const f of failures) console.log(" - " + f);
}
process.exit(failed === 0 ? 0 : 1);
