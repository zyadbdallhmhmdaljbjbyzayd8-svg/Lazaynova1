import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ok, requestIdOf } from "@/lib/api/http";
import {
  ARCH_PARITY,
  AUDIT_META,
  BRANCHES,
  CLOUD_READINESS,
  FEATURE_MATRIX,
  FREE_TIER_LIMITS,
  LOCAL_REPOS,
  MODELS,
  REPOS,
  ROADMAP,
  SCALE_ASSUMPTIONS,
  SCALE_STAGES,
  SECURITY_CLEAN,
  SECURITY_FINDINGS,
  TECH_DEBT,
  TEST_RUNS,
  VERDICT,
} from "@/lib/audit/auditReport";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/v1/audit-report            → structured evidence + verdict
 * GET /api/v1/audit-report?format=md  → the full 14-section Arabic report
 */
export async function GET(req: Request) {
  const rid = requestIdOf(req);
  const url = new URL(req.url);

  if (url.searchParams.get("format") === "md") {
    const path = join(process.cwd(), "docs/AUDIT_REPORT_AR.md");
    const body = existsSync(path) ? readFileSync(path, "utf8") : "# التقرير غير متوفر على القرص\n";
    return new Response(body, {
      headers: { "content-type": "text/markdown; charset=utf-8", "x-request-id": rid },
    });
  }

  return ok(
    {
      meta: AUDIT_META,
      repos: REPOS,
      localRepos: LOCAL_REPOS,
      branches: BRANCHES,
      testRuns: TEST_RUNS,
      models: MODELS,
      architectureParity: ARCH_PARITY,
      featureMatrix: FEATURE_MATRIX,
      securityFindings: SECURITY_FINDINGS,
      securityClean: SECURITY_CLEAN,
      technicalDebt: TECH_DEBT,
      cloudReadiness: CLOUD_READINESS,
      freeTierLimits: FREE_TIER_LIMITS,
      scalability: { assumptions: SCALE_ASSUMPTIONS, stages: SCALE_STAGES },
      roadmap: ROADMAP,
      verdict: VERDICT,
      summary: {
        findingsBySeverity: SECURITY_FINDINGS.reduce<Record<string, number>>((acc, f) => {
          acc[f.severity] = (acc[f.severity] ?? 0) + 1;
          return acc;
        }, {}),
        featuresTotal: FEATURE_MATRIX.length,
        featuresProdReady: FEATURE_MATRIX.filter((f) => f.prodReady).length,
        featuresTested: FEATURE_MATRIX.filter((f) => f.tested).length,
        techDebtItems: TECH_DEBT.length,
        testsExecuted: TEST_RUNS.length,
        testsPassed: TEST_RUNS.filter((t) => t.verdict === "PASS").length,
        testsBlocked: TEST_RUNS.filter((t) => t.verdict === "BLOCKED").length,
      },
    },
    { requestId: rid },
  );
}
