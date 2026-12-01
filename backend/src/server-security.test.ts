import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("server.ts enables helmet, configurable cors, and rate limiting", () => {
  const serverPath = path.resolve(process.cwd(), "src/server.ts");
  const content = fs.readFileSync(serverPath, "utf8");

  assert.match(content, /import helmet from "helmet";/);
  assert.match(content, /app\.use\(helmet\(\)\);/);
  assert.match(content, /process\.env\.CORS_ORIGIN/);
  assert.match(content, /createRateLimiter/);
  assert.match(content, /app\.use\("\/api", apiLimiter\);/);
  assert.match(content, /app\.use\("\/api\/auth", authLimiter, authRouter\);/);
});
