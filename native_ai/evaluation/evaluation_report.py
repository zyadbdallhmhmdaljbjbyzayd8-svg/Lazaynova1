from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

from native_ai.engines.l4_5_code_checker import check_python_files
from native_ai.engines.l4_verifier import evaluate_claim

ROOT = Path(".")
OUT_FILE = ROOT / "native_ai/evaluation/latest_report.json"


def inspect_checkpoints() -> list[dict]:
    ckpt_dir = ROOT / "native_ai/checkpoints"
    items: list[dict] = []
    if not ckpt_dir.is_dir():
        return items
    for pt in sorted(ckpt_dir.glob("*.pt")):
        items.append({
            "file": str(pt),
            "size_bytes": pt.stat().st_size,
            "sha256": hashlib.sha256(pt.read_bytes()).hexdigest(),
            "status": "PASS_STORED",
        })
    return items


def main() -> None:
    report = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "local_code_syntax": check_python_files(),
        "evidence_check": evaluate_claim(
            "ملف إعداد النموذج النشط ومجموعة v13 موجودان محلياً.",
            [
                "native_ai/runtime/active_model_config.json",
                "native_ai/datasets/v13_scale/l3_l4_expanded_v13.jsonl",
            ],
        ),
        "checkpoints": inspect_checkpoints(),
        "l3_free_generation_quality": "PARTIAL",
        "l5_agents_status": "under_development",
        "l6_orchestrator_status": "under_development",
        "cloud_hosting_and_free_quotas": "NOT TESTED / BLOCKED",
        "scale_load_test_1000_concurrent_300k_accounts": "NOT TESTED / BLOCKED",
    }
    OUT_FILE.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
