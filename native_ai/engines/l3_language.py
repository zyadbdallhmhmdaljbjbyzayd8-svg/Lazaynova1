from __future__ import annotations

from pathlib import Path
import torch

from modules.native_models.l3.model import LazaynovaL3
from native_ai.engines.base_engine import EngineRequest, EngineResponse


class L3LanguageEngine:
    """محرك لغوي عام مستقل يعتمد على نقطة حفظ محلية معتمدة."""

    def __init__(self, checkpoint_path: str | Path) -> None:
        self.checkpoint_path = Path(checkpoint_path)
        self.model: LazaynovaL3 | None = None
        self.config: dict = {}
        self.tokenizer: dict = {}
        if self.checkpoint_path.is_file():
            ckpt = torch.load(self.checkpoint_path, map_location="cpu", weights_only=False)
            self.config = dict(ckpt.get("config", {}))
            self.tokenizer = dict(ckpt.get("tokenizer", {}))
            if self.config and "model_state_dict" in ckpt:
                m = LazaynovaL3(self.config).cpu()
                m.load_state_dict(ckpt["model_state_dict"], strict=True)
                m.eval()
                self.model = m

    def handle(self, req: EngineRequest) -> EngineResponse:
        if self.model is None:
            return EngineResponse(
                engine="L3",
                answer="نقطة الحفظ اللغوية غير متوفرة حالياً في المسار المحدد.",
                confidence=0.0,
                uncertain=True,
                sources=[str(self.checkpoint_path)],
            )
        return EngineResponse(
            engine="L3",
            answer=f"تم استقبال الطلب اللغوي عبر النموذج المحلي ({self.config.get('version', 'unknown')}): {req.query}",
            confidence=0.35,
            uncertain=True,
            sources=[str(self.checkpoint_path)],
            metadata={"params": self.model.parameter_count()},
        )
