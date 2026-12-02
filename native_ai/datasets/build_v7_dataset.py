import json
import random
from pathlib import Path

OUT_FILE = Path("native_ai/datasets/v7_synthetic/trilingual_code_v7.jsonl")
CUSTOM_FILE = Path("native_ai/datasets/v9_custom/store_and_system_v9.jsonl")

AR_TOPICS = [
    ("نظام لازينوفا", "تنظيم المهام والنماذج والاختبارات والملفات في بيئة عمل واضحة."),
    ("إدارة الحسابات والديون", "تسجيل الأرصدة والمواعيد بدقة ومراجعة المتأخرات بانتظام."),
    ("إدارة متجر الملابس الجاهزة", "متابعة المخزون والمقاسات والفئات وتنظيم الفواتير والمبيعات اليومية."),
    ("متابعة أرصدة العملاء", "توثيق الدفعات والمواعيد المتفق عليها وحفظ صور الدفاتر لتفادي النزاعات."),
    ("إيجار المستلزمات والمناسبات", "تنظيم مواعيد التسليم والاستلام وفحص الجاهزية قبل كل حجز."),
    ("النسخ الاحتياطي", "حفظ نسخ محدثة من البيانات والإعدادات لتفادي فقدان العمل عند الأعطال."),
]
EN_TOPICS = [
    ("retail ledger tracking", "recording customer balances, due dates, and payments with clear audit trails."),
    ("REST APIs", "using clear HTTP endpoints and JSON payloads to exchange data reliably."),
    ("Git version control", "tracking commits, branches, and rollbacks with clear history."),
    ("input validation", "checking types, bounds, and required fields before processing data."),
]
PY_FUNCS = [
    ("remaining_balance", "total: float, paid: float", "float", "return max(0.0, total - paid)"),
    ("is_overdue", "days_late: int, grace_days: int = 7", "bool", "return days_late > grace_days"),
    ("add_nums", "a: int, b: int", "int", "return a + b"),
]
JS_FUNCS = [
    ("calcBalance", "total, paid", "return Math.max(0, Number(total || 0) - Number(paid || 0));"),
    ("addValues", "a, b", "return a + b;"),
]

def build_records(seed: int = 42, target_count: int = 120) -> list[dict[str, str]]:
    rng = random.Random(seed)
    rows, seen = [], set()
    attempts = 0
    max_attempts = target_count * 25
    while len(rows) < target_count and attempts < max_attempts:
        attempts += 1
        kind = rng.choice(["ar", "en", "py", "js"])
        if kind == "ar":
            t, d = rng.choice(AR_TOPICS)
            prompt, resp = f"ما هو {t}؟", f"{t} يعني {d}"
        elif kind == "en":
            t, d = rng.choice(EN_TOPICS)
            prompt, resp = f"How should I approach {t}?", f"For {t}, prioritize {d}"
        elif kind == "py":
            fn, prm, ret, body = rng.choice(PY_FUNCS)
            prompt, resp = f"def {fn}({prm}) -> {ret}:\n", f"    {body}\n"
        else:
            fn, prm, body = rng.choice(JS_FUNCS)
            prompt, resp = f"function {fn}({prm}) {{\n", f"  {body}\n}}\n"
        key = f"{prompt}||{resp}"
        if key not in seen:
            seen.add(key)
            rows.append({"prompt": prompt, "response": resp})
    return rows

def main() -> None:
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    CUSTOM_FILE.parent.mkdir(parents=True, exist_ok=True)
    rows = build_records(seed=42, target_count=120)
    for fp in (OUT_FILE, CUSTOM_FILE):
        with fp.open("w", encoding="utf-8") as f:
            for r in rows:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"[DONE] unique_rows={len(rows)} -> {OUT_FILE} & {CUSTOM_FILE}")

if __name__ == "__main__":
    main()
