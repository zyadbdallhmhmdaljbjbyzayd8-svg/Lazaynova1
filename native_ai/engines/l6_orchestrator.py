from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from native_ai.engines.l4_verifier import evaluate_claim

ROOT = Path(".")
CFG_PATH = ROOT / "native_ai/runtime/active_model_config.json"


def route_request(mode: str, claim: str = "", evidence_paths: list[str] | None = None) -> dict:
    cfg = json.loads(CFG_PATH.read_text(encoding="utf-8")) if CFG_PATH.is_file() else {}
    primary = cfg.get("active_primary_model", {})
    other = cfg.get("other_engines_status", {})

    if mode == "verify":
        result = evaluate_claim(claim, evidence_paths or [])
        return {
            "orchestrator": "L6",
            "routed_to": "L4_reasoning",
            "timestamp_utc": datetime.now(timezone.utc).isoformat(),
            "result": result,
            "other_engines_status": other,
        }

    return {
        "orchestrator": "L6",
        "routed_to": "L3_primary",
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "active_checkpoint": primary.get("checkpoint", "missing"),
        "generation_quality_note": "PARTIAL — compact byte-level L3 checkpoint; expand corpus/tokenizer for broader open-ended fluency.",
        "other_engines_status": other,
        "cloud_and_scale_status": "NOT TESTED / BLOCKED until verified free quota & real load tests",
    }


def main() -> None:
    out = {
        "l3_route": route_request("generate"),
        "l4_route": route_request(
            "verify",
            claim="إعداد L3 النشط ومجموعة v13 متوفران محلياً.",
            evidence_paths=["native_ai/runtime/active_model_config.json", "native_ai/datasets/v13_scale/l3_l4_expanded_v13.jsonl"],
        ),
    }
    print(json.dumps(out, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
