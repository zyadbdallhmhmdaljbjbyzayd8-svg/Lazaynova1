from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass
class EngineRequest:
    query: str
    task_type: str = "auto"
    context: dict[str, Any] = field(default_factory=dict)
    permissions: list[str] = field(default_factory=lambda: ["read"])


@dataclass
class EngineResponse:
    engine: str
    answer: str
    confidence: float
    uncertain: bool = False
    sources: list[str] = field(default_factory=list)
    metadata: dict[str, Any] = field(default_factory=dict)
