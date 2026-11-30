from __future__ import annotations

import subprocess
from pathlib import Path


def test_unified_engine_readiness_script_passes() -> None:
    repo_root = Path(__file__).resolve().parents[1]
    script_path = repo_root / "scripts/verify_unified_engine_readiness.sh"
    assert script_path.is_file()

    proc = subprocess.run(
        ["bash", str(script_path), str(repo_root)],
        capture_output=True,
        text=True,
        check=True,
    )
    assert "UNIFIED_ENGINE_READINESS=PASS" in proc.stdout
