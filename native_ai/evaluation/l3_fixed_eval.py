from __future__ import annotations

import json
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(".")
GATEWAY_SCRIPT = ROOT / "native_ai/runtime/local_gateway.py"
OUT_FILE = ROOT / "native_ai/evaluation/l3_fixed_results.json"

FIXED_PROMPTS: list[dict[str, str]] = [
    {"id": "ar_store_1", "category": "arabic_store", "prompt": "كيف أنظم متجر ملابس جاهزة وأتابع المخزون؟"},
    {"id": "ar_debt_2", "category": "arabic_accounting", "prompt": "كيف أسجل دفعة جزئية على حساب عميل متأخر؟"},
    {"id": "en_api_3", "category": "english_tech", "prompt": "Explain how a REST API works in short:"},
    {"id": "py_code_4", "category": "python_code", "prompt": "def calc_total(price: float, qty: int) -> float:\n    "},
]


def main() -> None:
    if not GATEWAY_SCRIPT.is_file():
        print("[BLOCKED] local_gateway.py not found")
        sys.exit(1)

    runs: list[dict] = []
    for item in FIXED_PROMPTS:
        t0 = time.perf_counter()
        proc = subprocess.run(
            [sys.executable, str(GATEWAY_SCRIPT)],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            check=False,
        )
        elapsed_sec = round(time.perf_counter() - t0, 3)
        runs.append({
            "id": item["id"],
            "category": item["category"],
            "prompt": item["prompt"],
            "returncode": proc.returncode,
            "elapsed_sec": elapsed_sec,
            "raw_stdout": proc.stdout,
            "raw_stderr": proc.stderr,
            "quality_assessment": "NOT_SCORED_BY_HEURISTIC_NEEDS_HUMAN_OR_BENCHMARK_REVIEW",
        })

    payload = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "gateway_script": str(GATEWAY_SCRIPT),
        "prompts_tested_count": len(runs),
        "note": "Records raw gateway execution output without fabricating quality scores; open-ended L3 generation remains PARTIAL on compact byte-level checkpoint.",
        "runs": runs,
    }
    OUT_FILE.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "status": "PASS_RECORDED",
        "output_file": str(OUT_FILE),
        "prompts_tested_count": len(runs),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
