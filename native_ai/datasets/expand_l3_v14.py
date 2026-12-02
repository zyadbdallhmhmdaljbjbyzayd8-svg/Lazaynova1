from __future__ import annotations

import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(".")
SRC_V13 = ROOT / "native_ai/datasets/v13_scale/l3_l4_expanded_v13.jsonl"
SRC_V11 = ROOT / "native_ai/datasets/v11_unified/l3_unified_v11.jsonl"
OUT_DIR = ROOT / "native_ai/datasets/v14_expanded"
OUT_FILE = OUT_DIR / "l3_expanded_v14.jsonl"
META_FILE = OUT_DIR / "dataset_v14_meta.json"

CLEAN_PAIRS: list[tuple[str, str, str]] = [
    (
        "كيف أنظم متجر ملابس جاهزة وأتابع المخزون؟",
        "قسّم الأصناف حسب الفئة والمقاس واللون، وسجّل كل دخول وخروج يومي، وحدد حد إعادة الطلب لكل صنف قبل نفاد الكمية.",
        "arabic_store",
    ),
    (
        "كيف أسجل دفعة جزئية على حساب عميل متأخر؟",
        "سجّل تاريخ الدفعة والمبلغ المستلم ورقم الإيصال، ثم اطرح المبلغ من الرصيد المتبقي وأبقِ سجل الدفعات السابقة محفوظاً دون حذف.",
        "arabic_accounting",
    ),
    (
        "Explain how a REST API works in short:",
        "A client sends an HTTP request such as GET or POST to an endpoint, and the server processes it and returns structured JSON with a status code.",
        "english_tech",
    ),
    (
        "def calc_total(price: float, qty: int) -> float:\n    ",
        "if price < 0 or qty < 0:\n        raise ValueError(\"price and qty must be non-negative\")\n    return round(price * qty, 2)",
        "python_code",
    ),
]


def norm_key(p: str, r: str) -> str:
    pn = re.sub(r"\s+", " ", p.strip().lower())
    rn = re.sub(r"\s+", " ", r.strip().lower())
    return hashlib.sha256(f"{pn}||{rn}".encode("utf-8")).hexdigest()


def load_jsonl(path: Path) -> list[dict[str, str]]:
    out: list[dict[str, str]] = []
    if not path.is_file():
        return out
    for line in path.read_text(encoding="utf-8", errors="ignore").splitlines():
        s = line.strip()
        if not s:
            continue
        try:
            obj = json.loads(s)
        except Exception:
            continue
        if isinstance(obj, dict):
            p = str(obj.get("prompt") or obj.get("instruction") or obj.get("question") or "").strip()
            r = str(obj.get("response") or obj.get("output") or obj.get("answer") or "").strip()
            dom = str(obj.get("domain") or "l3_general").strip()
            if len(p) >= 3 and len(r) >= 3:
                out.append({"prompt": p, "response": r, "domain": dom})
    return out


def main() -> None:
    seen: set[str] = set()
    rows: list[dict[str, str]] = []
    dups_skipped = 0
    added_clean = 0

    for src in [SRC_V13, SRC_V11]:
        for item in load_jsonl(src):
            k = norm_key(item["prompt"], item["response"])
            if k in seen:
                dups_skipped += 1
                continue
            seen.add(k)
            rows.append(item)

    for p, r, dom in CLEAN_PAIRS:
        k = norm_key(p, r)
        if k in seen:
            dups_skipped += 1
            continue
        seen.add(k)
        rows.append({"prompt": p, "response": r, "domain": dom})
        added_clean += 1

    with OUT_FILE.open("w", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")

    meta = {
        "dataset_id": "lazaynova-l3-expanded-v14",
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "sources": [str(SRC_V13), str(SRC_V11), "curated_local_pairs"],
        "output_file": str(OUT_FILE),
        "sha256": hashlib.sha256(OUT_FILE.read_bytes()).hexdigest(),
        "total_unique_records": len(rows),
        "new_curated_records_added": added_clean,
        "duplicates_skipped": dups_skipped,
        "generation_quality_note": "Dataset preparation PASS; open-ended L3 generation remains PARTIAL on small byte-level model until broader corpus and tokenizer scaling are completed.",
    }
    META_FILE.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(meta, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
