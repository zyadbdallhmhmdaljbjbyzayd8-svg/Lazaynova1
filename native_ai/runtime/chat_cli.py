from __future__ import annotations

import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(".")
GATEWAY = ROOT / "native_ai/runtime/local_gateway.py"
CONFIG_PATH = ROOT / "native_ai/runtime/active_model_config.json"
LOG_PATH = ROOT / "native_ai/runtime/chat_session_log.jsonl"


def load_active_info() -> dict:
    if not CONFIG_PATH.is_file():
        return {"checkpoint": "missing", "status": "PARTIAL"}
    cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    primary = cfg.get("active_primary_model", {})
    return {
        "checkpoint": primary.get("checkpoint", "unknown"),
        "params": primary.get("params", "unknown"),
        "stage": primary.get("stage", "unknown"),
    }


def run_gateway_once(prompt: str) -> dict:
    proc = subprocess.run(
        [sys.executable, str(GATEWAY)],
        cwd=str(ROOT),
        input=prompt + "\n",
        capture_output=True,
        text=True,
        check=False,
    )
    return {
        "returncode": proc.returncode,
        "stdout": proc.stdout.strip(),
        "stderr": proc.stderr.strip(),
    }


def append_log(entry: dict) -> None:
    with LOG_PATH.open("a", encoding="utf-8") as f:
        f.write(json.dumps(entry, ensure_ascii=False) + "\n")


def main() -> None:
    info = load_active_info()
    print(f"[LAZAYNOVA Chat CLI] Active: {info['checkpoint']} | Params: {info['params']} | Stage: {info['stage']}")
    print("اكتب رسالتك ثم Enter، أو اكتب /exit للخروج.")

    while True:
        try:
            user_msg = input("\nأنت > ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nتم إنهاء الجلسة.")
            break

        if not user_msg:
            continue
        if user_msg.lower() in {"/exit", "exit", "quit"}:
            print("تم إنهاء الجلسة وحفظ السجل محلياً.")
            break

        gw = run_gateway_once(user_msg)
        reply = gw["stdout"] if gw["stdout"] else "[لا يوجد مخرج نصي مباشر من البوابة في هذا الاختبار]"
        print(f"المساعد > {reply}")
        if gw["returncode"] != 0 and gw["stderr"]:
            print(f"[تنبيه تنفيذ] {gw['stderr']}")

        append_log({
            "timestamp_utc": datetime.now(timezone.utc).isoformat(),
            "active_checkpoint": info["checkpoint"],
            "user_message": user_msg,
            "gateway_returncode": gw["returncode"],
            "assistant_output": reply,
            "generation_quality_status": "PARTIAL",
        })


if __name__ == "__main__":
    main()
