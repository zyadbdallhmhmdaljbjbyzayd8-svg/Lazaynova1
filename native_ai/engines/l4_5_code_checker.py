from __future__ import annotations

import json
import py_compile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(".")
TARGET_DIR = ROOT / "native_ai"


def check_python_files() -> dict:
    checked: list[str] = []
    errors: list[dict[str, str]] = []

    for py_file in sorted(TARGET_DIR.rglob("*.py")):
        rel = str(py_file)
        try:
            py_compile.compile(str(py_file), doraise=True)
            checked.append(rel)
        except py_compile.PyCompileError as exc:
            errors.append({"file": rel, "error": str(exc)})

    return {
        "engine": "L4_5_coding",
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "status": "PASS" if not errors else "FAILED",
        "compiled_files_count": len(checked),
        "syntax_errors_count": len(errors),
        "syntax_errors": errors,
        "scope_note": "Syntax check only via py_compile; full code review, test suite, and multi-language execution remain PARTIAL / under_development.",
    }


def main() -> None:
    print(json.dumps(check_python_files(), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
