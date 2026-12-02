from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from native_ai.engines.base_engine import EngineRequest, EngineResponse
from native_ai.engines.l6_orchestrator import L6Orchestrator


@dataclass
class GatewaySession:
    user_id: str
    session_id: str
    scopes: list[str]


class InternalAIGateway:
    """بوابة ذكاء داخلية مستقلة تعزل الجلسات وتسجل المصادر وتمنع المزودين الخارجيين."""

    def __init__(self, orchestrator: L6Orchestrator | None = None) -> None:
        self.orchestrator = orchestrator or L6Orchestrator()
        self.audit_log: list[dict[str, Any]] = []

    def dispatch(self, session: GatewaySession, query: str, task_type: str = "auto", context: dict[str, Any] | None = None) -> EngineResponse:
        if not session.user_id.strip() or not session.session_id.strip():
            raise ValueError("Invalid session isolation parameters")
        req = EngineRequest(
            query=query,
            task_type=task_type,
            context=context or {},
            permissions=list(session.scopes),
        )
        res = self.orchestrator.route(req)
        self.audit_log.append({
            "user_id": session.user_id,
            "session_id": session.session_id,
            "engine": res.engine,
            "uncertain": res.uncertain,
            "sources": res.sources,
        })
        return res
