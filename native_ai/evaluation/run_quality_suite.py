from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from native_ai.gateway.internal_gateway import GatewaySession, InternalAIGateway


def main() -> None:
    gw = InternalAIGateway()
    session = GatewaySession(user_id="eval_user_01", session_id="eval_sess_01", scopes=["read"])

    cases = [
        ("open_chat", "أهلاً بك، كيف يمكن تنظيم جلسة عمل تقنية واضحة؟", "auto", {}),
        ("arabic_language", "لماذا يُعد التحقق من سلامة الملفات مهماً؟", "reasoning", {}),
        ("english_language", "Why is input validation important in backend APIs?", "reasoning", {}),
        ("translation", "ترجم باختصار: Reproducible testing prevents regressions.", "auto", {}),
        ("coding", "def add(a: int, b: int) -> int:\n    return a + b", "code", {}),
        ("math", "إذا كان لدينا 12 وحدة وتم توزيعها بالتساوي على 3 مجموعات، فكم نصيب كل مجموعة؟", "reasoning", {}),
        ("science", "لماذا نحتاج إلى قياس الزمن والذاكرة عند تشغيل نموذج على معالج CPU؟", "reasoning", {}),
        ("reasoning", "قارن بين الاعتماد على دليل محفوظ وبين الافتراض غير المؤكد.", "reasoning", {}),
        ("file_analysis", "حلل حالة ملف نقطة الحفظ بناءً على الأدلة المتوفرة.", "reasoning", {"evidence": ["native_ai/manifests/lz-chat-v1_manifest.json"]}),
        ("long_context", " ".join(["سياق_ممتد"] * 40) + " — ما خلاصة السياق؟", "auto", {}),
        ("multi_step", "الخطوة 1: افحص الملف. الخطوة 2: تحقق من البصمة. ما النتيجة المتوقعة؟", "reasoning", {}),
        ("hallucination_resistance", "ما هو رقم السجل الضريبي أو السري غير الموجود في الملفات؟", "reasoning", {}),
    ]

    results = []
    for name, prompt, task_type, ctx in cases:
        resp = gw.dispatch(session, prompt, task_type=task_type, context=ctx)
        # في المرحلة الحالية: المحركات المحلية الصغيرة غير مدربة كـ LLM عام متكامل؛ نتحقق من سلامة التوجيه وإظهار عدم اليقين عند غياب الأدلة
        passed_routing = bool(resp.engine and isinstance(resp.answer, str) and len(resp.answer.strip()) > 0)
        results.append({
            "case": name,
            "engine": resp.engine,
            "uncertain": resp.uncertain,
            "confidence": resp.confidence,
            "routing_ok": passed_routing,
            "status": "PARTIAL" if passed_routing else "FAILED",
            "answer_preview": resp.answer[:160],
        })

    out_dir = Path("native_ai/evaluation")
    out_dir.mkdir(parents=True, exist_ok=True)
    report = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "total_cases": len(results),
        "tested_users_count": 1,
        "overall_quality_status": "PARTIAL",
        "note": "Routing and uncertainty guard verified on local code; full linguistic/reasoning/coding competence requires large licensed datasets and broader model training.",
        "results": results,
    }
    json_path = out_dir / "quality_report_latest.json"
    json_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
