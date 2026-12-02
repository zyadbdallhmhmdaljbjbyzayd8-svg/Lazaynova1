from __future__ import annotations

from native_ai.engines.base_engine import EngineRequest, EngineResponse


class L5AgentEngine:
    """وكيل تنفيذي يلتزم بالصلاحيات المحددة ولا ينفذ أوامر خطرة خارج النطاق."""

    ALLOWED_TOOLS = {"inspect_manifest", "verify_sha256", "run_unit_check"}

    def plan_and_guard(self, req: EngineRequest, requested_tool: str) -> EngineResponse:
        if requested_tool not in self.ALLOWED_TOOLS:
            return EngineResponse(
                engine="L5",
                answer=f"تم رفض تنفيذ الأداة '{requested_tool}' لعدم إدراجها ضمن الصلاحيات المعتمدة.",
                confidence=0.9,
                uncertain=False,
                metadata={"allowed": False, "tool": requested_tool},
            )
        return EngineResponse(
            engine="L5",
            answer=f"الأداة '{requested_tool}' ضمن الصلاحيات المسموحة ويمكن جدولتها للتنفيذ.",
            confidence=0.75,
            uncertain=False,
            metadata={"allowed": True, "tool": requested_tool},
        )
