"""LAZAYNOVA Model Registry, SHA-256 integrity, and tokenizer/checkpoint compatibility."""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any


def compute_file_sha256(path: str | Path) -> str:
    p = Path(path)
    if not p.is_file():
        raise FileNotFoundError(f"Artifact file not found: {p}")
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


@dataclass
class DatasetRecord:
    dataset_id: str
    source: str
    license: str
    permitted_use: bool
    deduplicated: bool = False
    notes: str = ""

    def validate_governance(self) -> None:
        if not self.dataset_id.strip() or not self.source.strip() or not self.license.strip():
            raise ValueError("Dataset id, source, and license are required")
        if not self.permitted_use:
            raise PermissionError(f"Dataset '{self.dataset_id}' is not permitted for training")


@dataclass
class ModelEntry:
    model_id: str
    version: str
    architecture: str
    parameter_count: int | None
    checkpoint_path: str | None = None
    expected_sha256: str | None = None
    vocab_size: int = 512
    block_size: int = 128
    training_method: str = "from_scratch_causal_lm"
    memory_mb_estimate: int | None = None
    known_limitations: list[str] = field(default_factory=list)
    datasets: list[DatasetRecord] = field(default_factory=list)
    evaluations: dict[str, Any] = field(default_factory=dict)


class ModelRegistry:
    def __init__(self) -> None:
        self._models: dict[str, ModelEntry] = {}

    def register(self, entry: ModelEntry) -> None:
        for ds in entry.datasets:
            ds.validate_governance()
        self._models[entry.model_id] = entry

    def get(self, model_id: str) -> ModelEntry:
        if model_id not in self._models:
            raise KeyError(f"Unknown model in registry: {model_id}")
        return self._models[model_id]

    def list_models(self) -> list[dict[str, Any]]:
        return [
            {
                "model_id": m.model_id,
                "version": m.version,
                "architecture": m.architecture,
                "parameter_count": m.parameter_count,
                "vocab_size": m.vocab_size,
                "block_size": m.block_size,
                "checkpoint_path": m.checkpoint_path,
                "expected_sha256": m.expected_sha256,
                "datasets": [
                    {
                        "dataset_id": d.dataset_id,
                        "source": d.source,
                        "license": d.license,
                        "permitted_use": d.permitted_use,
                        "deduplicated": d.deduplicated,
                    }
                    for d in m.datasets
                ],
                "evaluations": m.evaluations,
                "known_limitations": list(m.known_limitations),
            }
            for m in self._models.values()
        ]

    def verify_checkpoint_and_tokenizer(
        self,
        model_id: str,
        tokenizer_vocab_size: int,
        checkpoint_payload: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        entry = self.get(model_id)
        if tokenizer_vocab_size <= 0:
            raise ValueError("tokenizer_vocab_size must be positive")
        if entry.vocab_size != tokenizer_vocab_size:
            raise ValueError(
                f"Tokenizer vocab_size ({tokenizer_vocab_size}) does not match "
                f"registered model vocab_size ({entry.vocab_size})"
            )

        actual_sha256: str | None = None
        if entry.checkpoint_path:
            actual_sha256 = compute_file_sha256(entry.checkpoint_path)
            if entry.expected_sha256 and actual_sha256 != entry.expected_sha256:
                raise ValueError(
                    f"SHA-256 mismatch for {model_id}: expected {entry.expected_sha256}, got {actual_sha256}"
                )

        if checkpoint_payload is not None:
            ckpt_cfg = checkpoint_payload.get("config")
            if isinstance(ckpt_cfg, dict):
                ckpt_vocab = ckpt_cfg.get("vocab_size")
                if isinstance(ckpt_vocab, int) and ckpt_vocab != tokenizer_vocab_size:
                    raise ValueError(
                        f"Checkpoint vocab_size ({ckpt_vocab}) != tokenizer vocab_size ({tokenizer_vocab_size})"
                    )
                ckpt_block = ckpt_cfg.get("block_size")
                if isinstance(ckpt_block, int) and ckpt_block != entry.block_size:
                    raise ValueError(
                        f"Checkpoint block_size ({ckpt_block}) != model block_size ({entry.block_size})"
                    )

        return {
            "model_id": entry.model_id,
            "version": entry.version,
            "vocab_size": tokenizer_vocab_size,
            "block_size": entry.block_size,
            "sha256": actual_sha256,
            "compatible": True,
        }

    def export_json(self, out_path: str | Path) -> Path:
        p = Path(out_path)
        p.write_text(json.dumps(self.list_models(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        return p
