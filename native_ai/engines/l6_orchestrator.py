from __future__ import annotations

from native_ai.engines.base_engine import EngineRequest, EngineResponse
from native_ai.engines.l3_language import L3LanguageEngine
from native_ai.engines.l4_reasoning import L4ReasoningEngine
from native_ai.engines.l45_coding import L45CodingEngine


class L6Orchestrator:
    """المنسّق الموحد لتوجيه الطلبات وتجميع النتائج دون الاعتماد على API تجاري."""

    def __init__(self, checkpoint_path: str = "native_ai/checkpoints/l3_checkpoint_v7.pt") -> None:
        self.l3 = L3LanguageEngine(checkpoint_path)
        self.l4 = L4ReasoningEngine()
        self.l45 = L45CodingEngine()

    def route(self, req: EngineRequest) -> EngineResponse:
        q = req.query.lower()
        if req.task_type == "code" or any(k in q for k in ("def ", "class ", "python", "كود", "برمج", "bug", "خطأ")):
            return self.l45.handle(req)
        if req.task_type == "reasoning" or any(k in q for k in ("لماذا", "قارن", "تحقق", "why", "compare", "verify")):
            return self.l4.handle(req)
        return self.l3.handle(req)
