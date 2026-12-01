import { ok, requestIdOf } from "@/lib/api/http";
import { BATCHES, fullTermuxRunbook, loadBatchScript } from "@/lib/termux/batches";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const rid = requestIdOf(req);
  const url = new URL(req.url);
  const format = url.searchParams.get("format");
  if (format === "runbook") {
    return new Response(fullTermuxRunbook(), { headers: { "content-type": "text/plain; charset=utf-8", "x-request-id": rid } });
  }
  const withScripts = url.searchParams.get("scripts") === "1";
  return ok(
    {
      count: BATCHES.length,
      delivery: { style: "heredoc / trusted python writer", secrets: "never requested, never printed", destructive: "forbidden (no git reset --hard, no git clean -fd)" },
      batches: BATCHES.map((b) => ({ ...b, script: withScripts ? loadBatchScript(b) : undefined })),
    },
    { requestId: rid },
  );
}
