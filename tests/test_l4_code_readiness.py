from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path


def test_l4_code_readiness_script_runs_and_reports_status() -> None:
    repo_root = Path(__file__).resolve().parents[1]
    script_path = repo_root / "scripts/verify_l4_code_readiness.py"
    assert script_path.is_file()

    proc = subprocess.run(
        [sys.executable, str(script_path), "--repo-root", str(repo_root)],
        capture_output=True,
        text=True,
        check=True,
    )
    payload = json.loads(proc.stdout)
    assert payload["all_required_files_present"] is True
    assert payload["missing_files"] == []
    assert payload["code_intelligence_bytes"] > 0
    assert isinstance(payload["typescript_package_present"], bool)
