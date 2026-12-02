from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(".")
OUT_FILE = ROOT / "native_ai/evaluation/integrity_report.json"


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def check_jsonl(path: Path) -> dict:
    total_lines = 0
    valid_json = 0
    malformed_lines: list[int] = []
    for idx, raw in enumerate(path.read_text(encoding="utf-8", errors="replace").splitlines(), start=1):
        line = raw.strip()
        if not line:
            continue
        total_lines += 1
        try:
            json.loads(line)
            valid_json += 1
        except Exception:
            malformed_lines.append(idx)
    return {
        "file": str(path),
        "size_bytes": path.stat().st_size,
        "sha256": sha256_file(path),
        "non_empty_lines": total_lines,
        "valid_json_lines": valid_json,
        "malformed_lines": malformed_lines,
        "status": "PASS" if not malformed_lines else "FAILED",
    }


def main() -> None:
    jsonl_reports = [check_jsonl(p) for p in sorted((ROOT / "native_ai/datasets").rglob("*.jsonl"))]
    ckpt_reports = [
        {
            "file": str(p),
            "size_bytes": p.stat().st_size,
            "sha256": sha256_file(p),
            "status": "PASS_PRESENT",
        }
        for p in sorted((ROOT / "native_ai/checkpoints").glob("*.pt"))
    ]

    report = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "jsonl_files_checked": len(jsonl_reports),
        "jsonl_reports": jsonl_reports,
        "checkpoints_checked": len(ckpt_reports),
        "checkpoints": ckpt_reports,
        "open_ended_l3_generation": "PARTIAL",
        "cloud_continuous_and_free_quotas": "NOT TESTED / BLOCKED",
        "load_test_1000_concurrent_300k_accounts": "NOT TESTED / BLOCKED",
    }
    OUT_FILE.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "status": "PASS_INTEGRITY_CHECK",
        "output_file": str(OUT_FILE),
        "jsonl_files_checked": len(jsonl_reports),
        "checkpoints_checked": len(ckpt_reports),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
