import { ok, requestIdOf } from "@/lib/api/http";
import { computeReadiness } from "@/lib/release/score";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const rid = requestIdOf(req);
  const report = await computeReadiness();
  return ok(report, { requestId: rid });
}
