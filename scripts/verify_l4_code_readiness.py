from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path


def verify_l4_code_readiness(repo_root: Path) -> dict:
    required_files = [
        "native_ai/knowledge_factory/code_intelligence.py",
        "tests/test_code_intelligence.py",
    ]
    missing_files = [p for p in required_files if not (repo_root / p).is_file()]
    code_intel_path = repo_root / "native_ai/knowledge_factory/code_intelligence.py"
    code_intel_size = code_intel_path.stat().st_size if code_intel_path.is_file() else 0

    node_bin = shutil.which("node")
    typescript_pkg_dir = repo_root / "backend/node_modules/typescript"
    typescript_available = typescript_pkg_dir.is_dir()

    return {
        "repo_root": str(repo_root),
        "missing_files": missing_files,
        "all_required_files_present": len(missing_files) == 0,
        "code_intelligence_bytes": code_intel_size,
        "node_available": node_bin is not None,
        "node_path": node_bin,
        "typescript_package_present": typescript_available,
        "ready_for_l4_code_static_checks": (
            len(missing_files) == 0 and code_intel_size > 0
        ),
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Verify LAZAYNOVA L4 Code module readiness."
    )
    parser.add_argument(
        "--repo-root",
        default=".",
        help="Path to LAZAYNOVA repository root",
    )
    args = parser.parse_args()

    repo_root = Path(args.repo_root).resolve()
    try:
        report = verify_l4_code_readiness(repo_root)
    except Exception as exc:
        print(f"L4_CODE_READINESS_ERROR: {exc}", file=sys.stderr)
        return 1

    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report["all_required_files_present"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
