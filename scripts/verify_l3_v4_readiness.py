from __future__ import annotations

import argparse
import importlib.util
import json
import sys
from pathlib import Path


def check_module_exists(repo_root: Path, rel_path: str) -> bool:
    return (repo_root / rel_path).is_file()


def load_manifest(manifest_path: Path) -> dict:
    if not manifest_path.is_file():
        raise FileNotFoundError(f"Manifest not found: {manifest_path}")
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError("Manifest root must be a JSON object")
    return data


def verify_l3_v4_readiness(repo_root: Path) -> dict:
    required_files = [
        "native_ai/datasets/build_v3_dataset.py",
        "native_ai/training/train_l3_v4.py",
        "native_ai/registry/model_registry.py",
        "modules/native_models/l3/model.py",
        "modules/native_models/l3/tokenizer.py",
        "native_ai/manifests/lz-chat-v1_manifest.json",
        ".github/workflows/native-l3-preflight.yml",
    ]

    missing_files = [p for p in required_files if not check_module_exists(repo_root, p)]
    manifest_data = load_manifest(repo_root / "native_ai/manifests/lz-chat-v1_manifest.json")

    torch_spec = importlib.util.find_spec("torch")
    pytest_spec = importlib.util.find_spec("pytest")

    checkpoint_verified = bool(manifest_data.get("checkpoint_verified", False))
    training_status = str(manifest_data.get("training_status", "UNKNOWN"))

    report = {
        "repo_root": str(repo_root),
        "missing_files": missing_files,
        "all_required_files_present": len(missing_files) == 0,
        "torch_available": torch_spec is not None,
        "pytest_available": pytest_spec is not None,
        "training_status": training_status,
        "checkpoint_verified": checkpoint_verified,
        "ready_for_cloud_training_preflight": (
            len(missing_files) == 0 and training_status != ""
        ),
    }
    return report


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Verify LAZAYNOVA L3 Native V4 structural readiness."
    )
    parser.add_argument(
        "--repo-root",
        default=".",
        help="Path to LAZAYNOVA repository root",
    )
    parser.add_argument(
        "--require-checkpoint-verified",
        action="store_true",
        help="Exit non-zero unless checkpoint_verified is true in manifest",
    )
    args = parser.parse_args()

    repo_root = Path(args.repo_root).resolve()
    try:
        report = verify_l3_v4_readiness(repo_root)
    except Exception as exc:
        print(f"READINESS_ERROR: {exc}", file=sys.stderr)
        return 1

    print(json.dumps(report, ensure_ascii=False, indent=2))

    if not report["all_required_files_present"]:
        return 1
    if args.require_checkpoint_verified and not report["checkpoint_verified"]:
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
