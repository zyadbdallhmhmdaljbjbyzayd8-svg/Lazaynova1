import { fail, ok, readJson, requestIdOf } from "@/lib/api/http";
import { search } from "@/lib/l4/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const rid = requestIdOf(req);
  const body = (await readJson(req, 8 * 1024).catch(() => ({}))) as { query?: unknown; k?: unknown; language?: unknown; kind?: unknown; pathContains?: unknown };
  if (typeof body.query !== "string" || !body.query.trim()) return fail("INVALID_QUERY", "query must be a non-empty string", 400, undefined, rid);
  const res = await search({
    query: body.query.slice(0, 400),
    k: typeof body.k === "number" ? body.k : 10,
    language: typeof body.language === "string" ? body.language : undefined,
    kind: typeof body.kind === "string" ? body.kind : undefined,
    pathContains: typeof body.pathContains === "string" ? body.pathContains : undefined,
  });
  return ok(res, { requestId: rid, status: res.available ? 200 : 409 });
}
