import { sql } from "drizzle-orm";
import { db } from "@/db";
import { models, repoFindings, users } from "@/db/schema";
import { fail, ok, requestIdOf, audit } from "@/lib/api/http";
import { RULES, consume } from "@/lib/security/ratelimit";
import { hashPassword, newId, signJwt } from "@/lib/security/auth";
import { FINDINGS, REPO_FACTS } from "@/lib/audit/findings";
import { ensureL3Model } from "@/lib/l3/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Idempotent first-run provisioning: creates the operator account, seeds the
 * model registry and the Batch-1 audit findings. Returns a JWT once.
 */
export async function POST(req: Request) {
  const rid = requestIdOf(req);
  const limit = consume(`bootstrap:${req.headers.get("x-forwarded-for") ?? "local"}`, RULES.auth);
  if (!limit.allowed) return fail("RATE_LIMITED", "too many bootstrap calls", 429, { retryAfterSeconds: limit.retryAfterSeconds }, rid);

  const existing = await db.select().from(users).orderBy(sql`${users.createdAt} ASC`).limit(1);
  let user = existing[0];
  let password: string | null = null;
  if (!user) {
    password = process.env.LZ_BOOTSTRAP_PASSWORD ?? `lzn-${newId("pw").slice(4, 16)}`;
    user = {
      id: newId("usr"),
      email: "operator@lazaynova.local",
      name: "LAZAYNOVA Operator",
      passwordHash: hashPassword(password),
      role: "admin",
      locale: "ar",
      createdAt: new Date(),
    };
    await db.insert(users).values(user);
  }

  await ensureL3Model();
  const engineModels = [
    { slug: "l4-code-intelligence", displayName: "LAZAYNOVA L4 Code Intelligence", layer: "L4", family: "static_analysis", notes: "Heuristic structural parser + dependency graph over the indexed workspace." },
    { slug: "l4-search-index", displayName: "LAZAYNOVA L4 Search", layer: "L4", family: "bm25_index", notes: "Lexical BM25 ranking with explainable scores. No embedding model is claimed." },
    { slug: "l5-research-core", displayName: "LAZAYNOVA L5 Research & Evolution", layer: "L5", family: "bounded_planner", notes: "Step-budgeted planner, grounded findings only, shell execution forbidden." },
    { slug: "gateway", displayName: "LAZAYNOVA AI Gateway", layer: "GATEWAY", family: "middleware", notes: "Auth, rate limiting, timeouts, provenance tagging and fallback." },
  ];
  for (const m of engineModels) {
    const found = await db.select().from(models).where(sql`${models.slug} = ${m.slug}`).limit(1);
    if (found[0]) continue;
    await db.insert(models).values({
      id: newId("mdl"),
      slug: m.slug,
      displayName: m.displayName,
      layer: m.layer,
      family: m.family,
      source: "native",
      status: "ready",
      version: "1.0.0",
      params: 0,
      license: "GPL-3.0-or-later",
      externalWeights: false,
      notes: m.notes,
      config: { deterministic: true, externalApis: false },
    });
  }

  const findingCount = await db.select({ n: sql<number>`count(*)::int` }).from(repoFindings);
  if (Number(findingCount[0]?.n ?? 0) === 0) {
    await db.insert(repoFindings).values(
      FINDINGS.map((f) => ({
        id: newId("fnd"),
        batch: f.batch,
        area: f.area,
        severity: f.severity,
        title: f.title,
        path: f.path ?? null,
        detail: f.detail,
        action: f.action,
        state: f.state,
      })),
    );
  }

  await audit(user.email, "bootstrap", "allow", "platform", { created: !existing[0] }, null);
  const token = signJwt({ sub: user.id, email: user.email, role: user.role }, 60 * 60 * 12);
  return ok(
    {
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
      token,
      generatedPassword: password,
      seeded: { findings: FINDINGS.length, repoFacts: REPO_FACTS.length, models: engineModels.length + 1 },
      note: password
        ? "First run: store this password now, it is returned once and never logged."
        : "Bootstrap already provisioned; a fresh token was issued.",
    },
    { requestId: rid },
  );
}
