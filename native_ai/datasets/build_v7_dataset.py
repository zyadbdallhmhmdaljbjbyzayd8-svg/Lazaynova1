import json
import random
from pathlib import Path

OUT_FILE = Path("native_ai/datasets/v7_synthetic/trilingual_code_v7.jsonl")


def build_records(seed: int = 42, target_count: int = 450) -> list[dict[str, str]]:
    rng = random.Random(seed)
    records: list[dict[str, str]] = []

    ar_topics = [
        ("نظام لازينوفا", "تنظيم المهام والنماذج والاختبارات والملفات في بيئة عمل واضحة."),
        ("إدارة الحسابات والديون", "تسجيل الأرصدة والمواعيد بدقة ومراجعة المتأخرات بشكل دوري."),
        ("النسخ الاحتياطي", "حفظ نسخ محدثة من البيانات والإعدادات لتفادي فقدان العمل عند الأعطال."),
        ("اختبار البرمجيات", "التحقق من الدوال والمدخلات والمخرجات لاكتشاف الأخطاء مبكراً."),
        ("تنظيم الكود", "تقسيم البرنامج إلى وحدات صغيرة واضحة يسهل صيانتها وتطويرها."),
        ("التحقق من السلامة", "مقارنة البصمات الرقمية للتأكد من سلامة الملفات قبل التحميل."),
        ("توثيق المشاريع", "كتابة شرح مختصر للواجهات وخطوات التشغيل لتسهيل الرجوع إليها."),
        ("إدارة الوقت والجهد", "ترتيب الأولويات والتركيز على خطوة واحدة واضحة حتى إتمامها."),
    ]
    ar_templates = [
        ("ما هو {topic}؟", "{topic} يعني {desc}"),
        ("كيف أطبّق {topic} بعمق؟", "لتحقيق {topic} بفعالية: {desc}"),
        ("لماذا يُعد {topic} مهماً؟", "أهمية {topic} تكمن في {desc}"),
        ("اذكر قاعدة عملية حول {topic}.", "القاعدة الأساسية في {topic} هي: {desc}"),
    ]

    en_topics = [
        ("REST APIs", "using clear HTTP endpoints and JSON payloads to exchange data reliably."),
        ("Git version control", "tracking commits, branches, and rollbacks with clear history."),
        ("database indexing", "accelerating lookups on key columns while balancing write costs."),
        ("input validation", "checking types, bounds, and required fields before processing data."),
        ("error handling", "catching failures explicitly and returning actionable diagnostics."),
        ("caching layers", "reusing recent results in fast memory to lower latency."),
        ("modular design", "isolating responsibilities into focused functions and modules."),
        ("automated testing", "running repeatable checks to catch regressions before release."),
    ]
    en_templates = [
        ("What is the core idea behind {topic}?", "{topic} centers on {desc}"),
        ("How should I approach {topic}?", "A practical approach to {topic} is {desc}"),
        ("Why does {topic} matter in software?", "{topic} matters because it focuses on {desc}"),
        ("Give a concise engineering tip on {topic}.", "For {topic}, prioritize {desc}"),
    ]

    py_funcs = [
        ("add_nums", "a: int, b: int", "int", "return a + b"),
        ("sub_nums", "a: int, b: int", "int", "return a - b"),
        ("mul_nums", "a: int, b: int", "int", "return a * b"),
        ("is_positive", "n: int", "bool", "return n > 0"),
        ("is_non_empty", "s: str", "bool", "return bool(s and s.strip())"),
        ("safe_first", "items: list", "object | None", "return items[0] if items else None"),
        ("clamp_val", "x: float, lo: float, hi: float", "float", "return max(lo, min(hi, x))"),
        ("word_total", "text: str", "int", "return len(text.split())"),
    ]

    js_funcs = [
        ("addValues", "a, b", "return a + b;"),
        ("subValues", "a, b", "return a - b;"),
        ("mulValues", "a, b", "return a * b;"),
        ("isPositive", "n", "return Number(n) > 0;"),
        ("hasText", "s", "return typeof s === 'string' && s.trim().length > 0;"),
        ("firstOrNull", "arr", "return Array.isArray(arr) && arr.length ? arr[0] : null;"),
    ]

    seen: set[str] = set()
    while len(records) < target_count:
        kind = rng.choice(["ar", "en", "py", "js"])
        if kind == "ar":
            topic, desc = rng.choice(ar_topics)
            q_tpl, a_tpl = rng.choice(ar_templates)
            prompt = q_tpl.format(topic=topic)
            response = a_tpl.format(topic=topic, desc=desc)
        elif kind == "en":
            topic, desc = rng.choice(en_topics)
            q_tpl, a_tpl = rng.choice(en_templates)
            prompt = q_tpl.format(topic=topic)
            response = a_tpl.format(topic=topic, desc=desc)
        elif kind == "py":
            fname, params, ret_t, body = rng.choice(py_funcs)
            prompt = f"def {fname}({params}) -> {ret_t}:\n"
            response = f"    {body}\n"
        else:
            fname, params, body = rng.choice(js_funcs)
            prompt = f"function {fname}({params}) {{\n"
            response = f"  {body}\n}}\n"

        key = f"{prompt}||{response}"
        if key not in seen:
            seen.add(key)
            records.append({"prompt": prompt, "response": response})

    return records


def main() -> None:
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    rows = build_records(seed=42, target_count=450)
    with OUT_FILE.open("w", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
    print(f"[OK] Wrote {len(rows)} clean records -> {OUT_FILE}")


if __name__ == "__main__":
    main()
