from __future__ import annotations

from native_ai.engines.base_engine import EngineRequest, EngineResponse


class L4ReasoningEngine:
    """محرك الاستدلال والبحث والتحقق مع التصريح الصريح بعدم اليقين."""

    def handle(self, req: EngineRequest) -> EngineResponse:
        evidence = req.context.get("evidence", [])
        if not evidence:
            return EngineResponse(
                engine="L4",
                answer=(
                    "لا تتوفر أدلة أو مصادر موثقة كافية داخل السياق الحالي لتأكيد إجابة قاطعة "
                    "حول: " + req.query
                ),
                confidence=0.2,
                uncertain=True,
                sources=[],
                metadata={"steps": ["check_evidence", "detect_uncertainty"]},
            )
        return EngineResponse(
            engine="L4",
            answer=f"تحليل استدلالي استناداً إلى {len(evidence)} مصدر/أدلة مرفقة.",
            confidence=0.6,
            uncertain=False,
            sources=[str(x) for x in evidence],
            metadata={"steps": ["collect_evidence", "synthesize"]},
        )
