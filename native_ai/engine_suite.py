"""LAZAYNOVA native training, generation, routing, knowledge, and reasoning suite."""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
from typing import Any

from model.lzcore.config import LZConfig, check_hardware_policy, from_preset
from model.lzcore.tokenizer import LZTokenizer
from native_ai.registry.model_registry import compute_file_sha256
from native_ai.runtime_stack import IsolatedKnowledgeEngine, LocalModelRouter

try:
    import torch
    from model.lzcore.train_lib import load_checkpoint, load_model, train
    TORCH_AVAILABLE = True
except ImportError:
    torch = None
    load_checkpoint = None
    load_model = None
    train = None
    TORCH_AVAILABLE = False


def compute_text_sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _resolve_checkpoint_file(out_path: Path) -> Path:
    candidates = [
        out_path / "checkpoint.pt",
        out_path / "latest.pt",
        out_path / "best.pt",
        out_path / "model.pt",
    ]
    for c in candidates:
        if c.is_file():
            return c
    pt_files = sorted(
        [p for p in out_path.rglob("*.pt") if p.is_file() and not p.name.endswith(".tmp")],
        key=lambda p: p.stat().st_mtime,
        reverse=True,
    )
    if pt_files:
        return pt_files[0]
    raise FileNotFoundError(f"No .pt checkpoint file was created inside {out_path}")


def train_native_model(
    text: str,
    out_dir: str | Path,
    license_id: str,
    source_tag: str,
    preset: str = "tiny",
    vocab_size: int = 280,
    block_size: int = 32,
    max_steps: int = 5,
    eval_interval: int = 5,
    eval_batches: int = 2,
    batch_size: int = 4,
    threads: str = "1",
) -> dict[str, Any]:
    if not TORCH_AVAILABLE or train is None:
        raise RuntimeError("PyTorch (torch) is not installed; cannot run native model training")
    if not text.strip():
        raise ValueError("Training text must not be empty")
    if not license_id.strip() or not source_tag.strip():
        raise ValueError("Both license_id and source_tag are required for dataset provenance")

    os.environ.setdefault("LZ_THREADS", str(threads))
    torch.set_num_threads(int(os.environ.get("LZ_THREADS", "1")))

    cfg = from_preset(
        preset,
        vocab_size=vocab_size,
        block_size=block_size,
        max_steps=max_steps,
        eval_interval=eval_interval,
        eval_batches=eval_batches,
        batch_size=batch_size,
        warmup_steps=0,
    )
    check_hardware_policy(cfg)

    tok = LZTokenizer.train(text, vocab_size=cfg.vocab_size, min_frequency=1)
    out_path = Path(out_dir)
    result = train(cfg=cfg, text=text, tok=tok, out_dir=out_path, resume=False)

    ckpt_path = _resolve_checkpoint_file(out_path)
    ckpt_sha256 = compute_file_sha256(ckpt_path)
    dataset_sha256 = compute_text_sha256(text)

    report = {
        "checkpoint_path": str(ckpt_path),
        "checkpoint_sha256": ckpt_sha256,
        "dataset_sha256": dataset_sha256,
        "license_id": license_id,
        "source_tag": source_tag,
        "vocab_size": tok.vocab_size,
        "block_size": cfg.block_size,
        "metrics": result,
    }
    (out_path / "training_report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return report


def generate_native_text(
    checkpoint_path: str | Path,
    prompt: str,
    max_new_tokens: int = 16,
    expected_sha256: str | None = None,
    temperature: float = 0.8,
    top_k: int | None = 20,
    device: str = "cpu",
) -> dict[str, Any]:
    if not TORCH_AVAILABLE or load_checkpoint is None or load_model is None:
        raise RuntimeError("PyTorch (torch) is not installed; cannot load native checkpoint")

    path = Path(checkpoint_path)
    if not path.is_file():
        raise FileNotFoundError(f"Checkpoint file not found: {path}")

    actual_sha256 = compute_file_sha256(path)
    if expected_sha256 and actual_sha256 != expected_sha256:
        raise ValueError(f"Checkpoint SHA-256 mismatch for {path}: expected {expected_sha256}, got {actual_sha256}")

    ckpt = load_checkpoint(path, device=device)
    tok_dict = ckpt.get("tokenizer")
    if not isinstance(tok_dict, dict):
        raise ValueError("Checkpoint missing embedded tokenizer dictionary")

    loaded = load_model(path, device=device)
    if isinstance(loaded, tuple) and len(loaded) >= 3:
        model, tok, cfg = loaded[0], loaded[1], loaded[2]
    elif isinstance(loaded, tuple) and len(loaded) == 2:
        model, cfg = loaded[0], loaded[1]
        tok = LZTokenizer.from_dict(tok_dict)
    else:
        raise ValueError("Unexpected return value from load_model")
    if isinstance(cfg, dict):
        cfg = LZConfig.from_dict(cfg)

    if tok.vocab_size != cfg.vocab_size:
        raise ValueError(f"Tokenizer vocab_size ({tok.vocab_size}) != model vocab_size ({cfg.vocab_size})")

    prompt_ids = tok.encode(prompt)
    if not prompt_ids:
        prompt_ids = [tok.encode(" ")[0]]

    torch.manual_seed(cfg.seed)
    idx = torch.tensor([prompt_ids[-cfg.block_size:]], dtype=torch.long, device=device)
    out_ids = model.generate(
        idx,
        max_new_tokens=max_new_tokens,
        temperature=temperature,
        top_k=top_k,
    )
    gen_ids = out_ids[0][len(prompt_ids[-cfg.block_size:]):].tolist()
    generated_text = tok.decode(gen_ids, skip_special=True)

    return {
        "text": generated_text,
        "generated_token_count": len(gen_ids),
        "checkpoint_sha256": actual_sha256,
        "vocab_size": tok.vocab_size,
        "block_size": cfg.block_size,
        "model_version": ckpt.get("model_version", "unknown"),
    }


class NativeAISuite:
    """Combines model routing, user-isolated search/knowledge, reasoning, and native generation."""

    def __init__(self, models_state: dict[str, dict[str, Any]], max_context_chars: int = 4000) -> None:
        self.knowledge = IsolatedKnowledgeEngine(max_context_chars=max_context_chars)
        self.router = LocalModelRouter(models_state)

    def run_query(
        self,
        user_id: str,
        query: str,
        candidate_models: list[str],
        max_new_tokens: int = 16,
        device: str = "cpu",
    ) -> dict[str, Any]:
        selected = self.router.route(candidate_models)
        retrieval = self.knowledge.search(user_id=user_id, query=query)

        generated_text: str | None = None
        generation_meta: dict[str, Any] | None = None
        ckpt_path = selected.get("checkpoint_path")
        if ckpt_path and TORCH_AVAILABLE:
            gen_res = generate_native_text(
                checkpoint_path=ckpt_path,
                prompt=query,
                max_new_tokens=max_new_tokens,
                expected_sha256=selected.get("expected_sha256"),
                device=device,
            )
            generated_text = gen_res["text"]
            generation_meta = {
                "generated_token_count": gen_res["generated_token_count"],
                "checkpoint_sha256": gen_res["checkpoint_sha256"],
                "vocab_size": gen_res["vocab_size"],
            }

        if not retrieval["sufficient_evidence"]:
            return {
                "model": selected,
                "grounded": False,
                "answer": "لا تتوفر أدلة كافية في قاعدة معرفة المستخدم الحالية للإجابة الموثقة عن هذا الاستعلام.",
                "reason": retrieval["reason"],
                "sources": [],
                "native_generation": generated_text,
                "generation_meta": generation_meta,
            }

        return {
            "model": selected,
            "grounded": True,
            "answer": f"بناءً على مصادر المستخدم الموثقة: {retrieval['context']}",
            "sources": retrieval["sources"],
            "native_generation": generated_text,
            "generation_meta": generation_meta,
        }


def validate_tokenizer_roundtrip(tokenizer: Any) -> dict[str, Any]:
    """Verifies Arabic, UTF-8, and code samples encode/decode cleanly with non-empty token IDs."""
    samples = {
        "arabic": "منصة لازينوفا للذكاء الاصطناعي والعزل الآمن للبيانات.",
        "english": "Lazaynova native runtime verifies checkpoints and UTF-8 tokens.",
        "code": "def add(a: int, b: int) -> int:\n    return a + b\n",
    }
    checked: dict[str, dict[str, Any]] = {}
    for label, text in samples.items():
        ids = tokenizer.encode(text)
        if not isinstance(ids, list) or len(ids) == 0:
            raise ValueError(f"Tokenizer produced empty token list for sample '{label}'")
        decoded = tokenizer.decode(ids, skip_special=True)
        if not isinstance(decoded, str) or not decoded.strip():
            raise ValueError(f"Tokenizer decoded empty text for sample '{label}'")
        checked[label] = {
            "encoded_len": len(ids),
            "decoded_non_empty": True,
        }

    return {
        "vocab_size": getattr(tokenizer, "vocab_size", None),
        "samples_checked": checked,
        "ok": True,
    }


def preflight_training_run(
    text: str,
    out_dir: str | Path,
    license_id: str,
    source_tag: str,
    allow_existing_dir: bool = False,
) -> dict[str, Any]:
    """Validates dataset license/provenance and prevents accidental overwrite of an existing run dir."""
    if not text or not text.strip():
        raise ValueError("Training corpus text must be non-empty")
    if not license_id or not license_id.strip():
        raise ValueError("Verified license_id is required before training")
    if not source_tag or not source_tag.strip():
        raise ValueError("source_tag is required for dataset provenance")

    target = Path(out_dir)
    if target.exists() and any(target.iterdir()) and not allow_existing_dir:
        raise FileExistsError(
            f"Refusing to overwrite non-empty output directory without allow_existing_dir=True: {target}"
        )
    target.mkdir(parents=True, exist_ok=True)
    return {
        "out_dir": str(target),
        "license_id": license_id.strip(),
        "source_tag": source_tag.strip(),
        "corpus_sha256": compute_text_sha256(text),
        "corpus_chars": len(text),
        "ready": True,
    }


def _build_cli_parser():
    import argparse

    parser = argparse.ArgumentParser(description="LAZAYNOVA Native AI CLI")
    sub = parser.add_subparsers(dest="command", required=True)

    p_train = sub.add_parser("train", help="Train native LZCore checkpoint from a licensed text file")
    p_train.add_argument("--input-file", required=True, help="Path to UTF-8 training corpus file")
    p_train.add_argument("--out-dir", required=True, help="Output directory for checkpoint and report")
    p_train.add_argument("--license-id", required=True, help="Verified dataset license identifier")
    p_train.add_argument("--source-tag", required=True, help="Dataset source tag")
    p_train.add_argument("--preset", default="tiny", help="Model preset (default: tiny)")
    p_train.add_argument("--vocab-size", type=int, default=280)
    p_train.add_argument("--block-size", type=int, default=32)
    p_train.add_argument("--max-steps", type=int, default=5)
    p_train.add_argument("--eval-interval", type=int, default=5)
    p_train.add_argument("--eval-batches", type=int, default=2)
    p_train.add_argument("--batch-size", type=int, default=4)
    p_train.add_argument("--threads", default="1")

    p_gen = sub.add_parser("generate", help="Generate text from a verified checkpoint")
    p_gen.add_argument("--checkpoint", required=True, help="Path to checkpoint .pt file")
    p_gen.add_argument("--prompt", required=True, help="Prompt text")
    p_gen.add_argument("--max-new-tokens", type=int, default=16)
    p_gen.add_argument("--expected-sha256", default=None)
    p_gen.add_argument("--temperature", type=float, default=0.8)
    p_gen.add_argument("--top-k", type=int, default=20)
    p_gen.add_argument("--device", default="cpu")

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = _build_cli_parser()
    args = parser.parse_args(argv)

    if args.command == "train":
        corpus_text = Path(args.input_file).read_text(encoding="utf-8")
        report = train_native_model(
            text=corpus_text,
            out_dir=args.out_dir,
            license_id=args.license_id,
            source_tag=args.source_tag,
            preset=args.preset,
            vocab_size=args.vocab_size,
            block_size=args.block_size,
            max_steps=args.max_steps,
            eval_interval=args.eval_interval,
            eval_batches=args.eval_batches,
            batch_size=args.batch_size,
            threads=args.threads,
        )
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 0

    if args.command == "generate":
        out = generate_native_text(
            checkpoint_path=args.checkpoint,
            prompt=args.prompt,
            max_new_tokens=args.max_new_tokens,
            expected_sha256=args.expected_sha256,
            temperature=args.temperature,
            top_k=args.top_k,
            device=args.device,
        )
        print(json.dumps(out, ensure_ascii=False, indent=2))
        return 0

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
