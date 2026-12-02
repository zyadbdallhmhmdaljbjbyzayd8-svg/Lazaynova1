from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from native_ai.engines.l4_5_code_checker import check_python_files
from native_ai.engines.l4_verifier import evaluate_claim
from native_ai.engines.l5_agent_runner import run_safe_steps
from native_ai.engines.l6_orchestrator import route_request

ROOT = Path(".")
OUT_PATH = ROOT / "native_ai/evaluation/quality_results.json"


def main() -> None:
    code_res = check_python_files()
    l4_existing = evaluate_claim(
        "ملف إعداد L3 النشط ومجموعة v13 موجودان محلياً.",
        [
            "native_ai/runtime/active_model_config.json",
            "native_ai/datasets/v13_scale/l3_l4_expanded_v13.jsonl",
        ],
    )
    l4_uncertain = evaluate_claim(
        "تم اختبار 1,000 مستخدم متزامن أو 300,000 حساب فعلياً.",
        ["benchmarks/real_load_test.json"],
    )
    l5_res = run_safe_steps()
    l6_res = route_request(
        "verify",
        claim="التحقق الموحد عبر L6 وL4.",
        evidence_paths=["native_ai/runtime/active_model_config.json"],
    )

    results = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "suite_summary": {
            "l4_5_python_syntax": code_res.get("status", "NOT TESTED"),
            "l4_evidence_present": "PASS" if l4_existing.get("status") == "EVIDENCE_CHECKED" else "FAILED",
            "l4_uncertainty_guard": "PASS" if l4_uncertain.get("status") == "UNCERTAIN_NO_EVIDENCE" else "FAILED",
            "l5_readonly_git_runner": "PASS" if l5_res.get("status") == "PARTIAL_LOCAL_RUNNER" else "FAILED",
            "l6_routing_core": "PASS" if l6_res.get("routed_to") == "L4_reasoning" else "FAILED",
            "l3_open_ended_generation": "PARTIAL",
            "cloud_continuous_and_free_quotas": "NOT TESTED / BLOCKED",
            "load_test_1000_concurrent_300k_accounts": "NOT TESTED / BLOCKED",
        },
        "details": {
            "l4_5": code_res,
            "l4_existing": l4_existing,
            "l4_uncertain": l4_uncertain,
            "l5": l5_res,
            "l6": l6_res,
        },
    }

    OUT_PATH.write_text(json.dumps(results, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(results, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
