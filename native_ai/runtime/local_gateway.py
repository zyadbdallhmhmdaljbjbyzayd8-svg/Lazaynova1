from __future__ import annotations

import hashlib
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(".")
CFG_PATH = ROOT / "native_ai/runtime/active_model_config.json"
GEN_SCRIPT = ROOT / "native_ai/generate_any_l3.py"


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> None:
    if not CFG_PATH.is_file():
        print("[BLOCKED] Missing active_model_config.json")
        sys.exit(1)

    cfg = json.loads(CFG_PATH.read_text(encoding="utf-8"))
    primary = cfg.get("active_primary_model", {})
    ckpt_str = str(primary.get("checkpoint", ""))
    expected_sha = str(primary.get("sha256", ""))
    ckpt_path = ROOT / ckpt_str

    if not ckpt_str or not ckpt_path.is_file():
        print(f"[FAILED] Checkpoint not found: {ckpt_str}")
        sys.exit(1)

    actual_sha = sha256_file(ckpt_path)
    sha_ok = (not expected_sha) or (actual_sha == expected_sha)

    status = {
        "gateway_mode": "local_independent_only",
        "external_commercial_api": False,
        "engine": primary.get("engine", "L3"),
        "checkpoint": ckpt_str,
        "sha256_actual": actual_sha,
        "sha256_verified": sha_ok,
        "other_engines": cfg.get("other_engines_status", {}),
        "cloud_continuous_hosting": "NOT TESTED / BLOCKED until verified free quota & load tests",
    }
    print(json.dumps(status, ensure_ascii=False, indent=2))

    if not sha_ok:
        print("[BLOCKED] SHA-256 mismatch; aborting inference.")
        sys.exit(1)

    if GEN_SCRIPT.is_file():
        cmd = [sys.executable, str(GEN_SCRIPT), "--ckpt", str(ckpt_path), "--max-tokens", "40", "--temp", "0.35"]
        subprocess.run(cmd, check=False)


if __name__ == "__main__":
    main()
