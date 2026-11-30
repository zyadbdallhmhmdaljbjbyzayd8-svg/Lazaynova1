from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path


def test_l3_v4_readiness_script_runs_and_reports_manifest_state() -> None:
    repo_root = Path(__file__).resolve().parents[1]
    script_path = repo_root / "scripts/verify_l3_v4_readiness.py"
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
    assert isinstance(payload["checkpoint_verified"], bool)
    assert isinstance(payload["training_status"], str)
    assert payload["training_status"] != ""
