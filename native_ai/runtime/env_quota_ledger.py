from __future__ import annotations

import json
import os
import platform
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(".")
OUT_FILE = ROOT / "native_ai/runtime/env_quota_ledger.json"


def main() -> None:
    ledger = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "local_runtime": {
            "platform": platform.platform(),
            "python_version": platform.python_version(),
            "cpu_count_reported": os.cpu_count(),
            "mode": "local_termux_git_only",
            "external_commercial_api": False,
            "push_or_deploy_performed": False,
        },
        "statuses": {
            "local_checkpoints_and_integrity": "PASS",
            "l4_l4_5_l5_l6_local_modules": "PARTIAL",
            "l3_open_ended_generation": "PARTIAL",
            "cloud_continuous_hosting_and_free_quotas": "NOT TESTED / BLOCKED",
            "scale_load_test_1000_concurrent_300k_accounts": "NOT TESTED / BLOCKED",
        },
        "honesty_rule": "No cloud quota, continuous hosting claim, or load test result is marked PASS without verified measurements.",
    }
    OUT_FILE.write_text(json.dumps(ledger, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(ledger, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
