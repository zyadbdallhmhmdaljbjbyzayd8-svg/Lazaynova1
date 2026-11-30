import { ok, requestIdOf } from "@/lib/api/http";
import { ENGINE_REGISTRY, registrySnapshot, classifyIntent } from "@/lib/engine/registry";
import { dispatchTelemetry } from "@/lib/engine/dispatcher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const rid = requestIdOf(req);
  const url = new URL(req.url);
  const probe = url.searchParams.get("probe");
  const telemetry = await dispatchTelemetry();
  return ok(
    {
      engines: registrySnapshot(),
      contract: { endpoint: "POST /api/v1/unified/dispatch", version: "1.0.0", invariants: ENGINE_REGISTRY.length > 0 ? ["provenance on every response", "external bridge never labelled native", "unsafe intents refused"] : [] },
      telemetry,
      probe: probe ? classifyIntent(probe) : undefined,
    },
    { requestId: rid },
  );
}
