import { fail, ok, requestIdOf } from "@/lib/api/http";
import { findBatch, loadBatchScript } from "@/lib/termux/batches";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const rid = requestIdOf(req);
  const { id } = await ctx.params;
  const batch = findBatch(id);
  if (!batch) return fail("BATCH_NOT_FOUND", `unknown batch '${id}'`, 404, undefined, rid);
  const script = loadBatchScript(batch);
  const url = new URL(req.url);
  if (url.searchParams.get("raw") === "1") {
    return new Response(script ?? `# missing ${batch.scriptPath}\n`, { headers: { "content-type": "text/x-shellscript; charset=utf-8", "x-request-id": rid } });
  }
  return ok({ batch, script }, { requestId: rid });
}
