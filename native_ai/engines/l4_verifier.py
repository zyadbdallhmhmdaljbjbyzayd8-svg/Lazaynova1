from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(".")
CFG_PATH = ROOT / "native_ai/runtime/active_model_config.json"
DATASET_V13 = ROOT / "native_ai/datasets/v13_scale/l3_l4_expanded_v13.jsonl"


def evaluate_claim(claim: str, evidence_paths: list[str]) -> dict:
    verified_files: list[str] = []
    missing_files: list[str] = []

    for rel in evidence_paths:
        p = ROOT / rel
        if p.is_file():
            verified_files.append(f"{rel} (sha256={hashlib.sha256(p.read_bytes()).hexdigest()[:16]}...)")
        else:
            missing_files.append(rel)

    if not verified_files:
        return {
            "engine": "L4_reasoning",
            "status": "UNCERTAIN_NO_EVIDENCE",
            "claim": claim,
            "confidence": 0.0,
            "answer": "لا تتوفر أدلة أو ملفات موثقة كافية في السجلات الحالية لتأكيد هذا الادعاء؛ أُظهر عدم اليقين ولا أختلق إجابة.",
            "missing_evidence": missing_files,
        }

    return {
        "engine": "L4_reasoning",
        "status": "EVIDENCE_CHECKED",
        "claim": claim,
        "confidence": 0.7 if not missing_files else 0.4,
        "answer": "تم التحقق من وجود الملفات المرجعية المحددة وبصماتها المحلية؛ أي ادعاء يتجاوز محتواها أو لم يُختبر عملياً يبقى غير مؤكد.",
        "verified_evidence": verified_files,
        "missing_evidence": missing_files,
    }


def main() -> None:
    report = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "case_1_existing_artifacts": evaluate_claim(
            "ملف إعداد النموذج النشط ومجموعة v13 موجودان محلياً.",
            [str(CFG_PATH), str(DATASET_V13)],
        ),
        "case_2_unverified_scale_claim": evaluate_claim(
            "تم اختبار 1,000 مستخدم متزامن أو 300,000 حساب فعلياً في بيئة سحابية دائمة.",
            ["benchmarks/real_1000_concurrent_load_test.json"],
        ),
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
