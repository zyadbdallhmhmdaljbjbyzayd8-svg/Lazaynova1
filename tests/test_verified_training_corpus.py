from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path


def test_build_verified_training_corpus_generates_valid_jsonl(tmp_path: Path) -> None:
    repo_root = Path(__file__).resolve().parents[1]
    script_path = repo_root / "scripts/build_verified_training_corpus.py"
    out_rel = "tmp_verified_samples.jsonl"

    proc = subprocess.run(
        [sys.executable, str(script_path), "--repo-root", str(tmp_path), "--output", out_rel],
        capture_output=True,
        text=True,
        check=True,
    )
    meta = json.loads(proc.stdout)
    assert meta["records_count"] == 5
    assert len(meta["sha256"]) == 64

    jsonl_path = tmp_path / out_rel
    assert jsonl_path.is_file()
    lines = jsonl_path.read_text(encoding="utf-8").strip().splitlines()
    assert len(lines) == 5

    for line in lines:
        obj = json.loads(line)
        for field in ("id", "domain", "source", "title", "summary", "prompt", "response"):
            assert isinstance(obj[field], str) and obj[field].strip()
