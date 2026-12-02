from __future__ import annotations

import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(".")
ALLOWED_READONLY_CMDS = [
    ["git", "rev-parse", "--abbrev-ref", "HEAD"],
    ["git", "status", "-s"],
    ["git", "log", "-n", "3", "--oneline"],
]


def run_safe_steps() -> dict:
    steps_log: list[dict] = []
    for cmd in ALLOWED_READONLY_CMDS:
        proc = subprocess.run(cmd, cwd=str(ROOT), capture_output=True, text=True, check=False)
        steps_log.append({
            "command": " ".join(cmd),
            "returncode": proc.returncode,
            "stdout": proc.stdout.strip(),
            "stderr": proc.stderr.strip(),
        })

    return {
        "engine": "L5_agents",
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "status": "PARTIAL_LOCAL_RUNNER",
        "destructive_actions_blocked": True,
        "external_push_or_deploy": False,
        "steps_executed": steps_log,
        "scope_note": "Read-only local git inspection agent; autonomous multi-tool cloud execution and external permissions remain under_development / NOT TESTED.",
    }


def main() -> None:
    print(json.dumps(run_safe_steps(), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
