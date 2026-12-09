from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

import torch

ROOT = Path(__file__).resolve().parents[2]
CHECKPOINT = ROOT / "native_ai/checkpoints/l3_checkpoint_v3.pt"

class InternalAIGateway:

    @staticmethod
    def _validate_local_endpoint(value):
        """
        Local AI only.

        External HTTPS endpoints are rejected.
        """

        if value is None:
            return "http://127.0.0.1"

        endpoint = str(value).strip()

        allowlist = {
            "http://127.0.0.1",
            "http://127.0.0.1:8787",
            "http://127.0.0.1:8788",
            "http://localhost",
            "http://localhost:8787",
            "http://localhost:8788",
        }

        if endpoint in allowlist:
            return endpoint

        raise PermissionError(
            f"External endpoint blocked: {endpoint}"
        )

    """
    Local-only LAZAYNOVA L3 V3 inference gateway.
    Loads the same model and tokenizer used by train_l3_v3.py.
    No external model APIs and no fabricated responses.
    """

    def __init__(self, local_endpoint: str | None = None):
        self.model = None

        self.local_endpoint = self._validate_local_endpoint(
            local_endpoint
        )
        self.tokenizer = None
        self.config = None
        self.model_status = "NOT_LOADED"
        self.checkpoint_info = {}
        self.device = torch.device("cpu")
        self.load_error = None
        self.load_model(required=False)

    def load_model(self, required=False):
        if self.model is not None:
            return True

        try:
            if not CHECKPOINT.is_file():
                raise FileNotFoundError(
                    f"V3 checkpoint not found: {CHECKPOINT}"
                )

            # weights_only=True prevents arbitrary pickle object loading.
            payload = torch.load(
                CHECKPOINT,
                map_location="cpu",
                weights_only=True
            )

            if not isinstance(payload, dict):
                raise TypeError("Checkpoint root must be a dictionary")

            if payload.get("format") != "LAZAYNOVA_L3_CHECKPOINT_V3":
                raise ValueError("Unexpected checkpoint format")

            config = payload.get("config")
            state = payload.get("model_state_dict")
            tok_cfg = payload.get("tokenizer")

            if not isinstance(config, dict):
                raise ValueError("Missing model config")
            if not isinstance(state, dict) or not state:
                raise ValueError("Missing model_state_dict")
            if not isinstance(tok_cfg, dict):
                raise ValueError("Missing tokenizer metadata")

            expected = {
                "vocab_size": 260,
                "d_model": 128,
                "n_heads": 4,
                "n_layers": 2,
                "ff_dim": 256,
                "context_length": 128,
            }
            for key, value in expected.items():
                if config.get(key) != value:
                    raise ValueError(
                        f"Unexpected V3 config {key}: {config.get(key)!r}"
                    )

            expected_tok = {
                "name": "native_utf8_byte",
                "vocab_size": 260,
                "pad": 0,
                "unk": 1,
                "bos": 2,
                "eos": 3,
                "byte_offset": 4,
            }
            for key, value in expected_tok.items():
                if tok_cfg.get(key) != value:
                    raise ValueError(
                        f"Tokenizer mismatch for {key}: {tok_cfg.get(key)!r}"
                    )

            # Import the exact architecture used by the V3 trainer.
            from modules.native_models.l3.model import LazaynovaL3
            from modules.native_models.l3.tokenizer import ByteTokenizer

            model = LazaynovaL3(config).to(self.device)

            # Strict loading: missing or unexpected tensors cause failure.
            model.load_state_dict(state, strict=True)
            model.eval()

            for name, parameter in model.named_parameters():
                if not torch.isfinite(parameter).all().item():
                    raise ValueError(
                        f"Non-finite model parameter: {name}"
                    )

            tokenizer = ByteTokenizer()

            self.model = model
            self.tokenizer = tokenizer
            self.config = config
            self.checkpoint_info = {
                "format": payload["format"],
                "model_name": payload.get("model_name", "LAZAYNOVA L3"),
                "parameter_count": sum(
                    p.numel() for p in model.parameters()
                ),
                "training": payload.get("training", {}),
                "checkpoint": str(CHECKPOINT),
            }
            self.model_status = "READY_NATIVE_V3"
            self.load_error = None

            return True

        except Exception as exc:
            self.model = None
            self.tokenizer = None
            self.config = None
            self.model_status = "LOAD_FAILED"
            self.load_error = f"{type(exc).__name__}: {exc}"

            if required:
                raise RuntimeError(self.load_error) from exc

            return False

    def model_status_report(self):
        info = {
            "status": self.model_status,
            "model": "LAZAYNOVA L3 V3",
            "architecture": "native decoder-only transformer",
            "device": "cpu",
            "external_weights": False,
            "external_ai_apis": False,
            "inference_ready": self.model is not None,
            "checkpoint_exists": CHECKPOINT.is_file(),
        }

        if self.model is not None:
            info.update({
                "parameter_count": self.checkpoint_info["parameter_count"],
                "context_length": self.config["context_length"],
                "vocab_size": self.config["vocab_size"],
                "checkpoint_format": self.checkpoint_info["format"],
            })

            training = self.checkpoint_info.get("training", {})
            if isinstance(training, dict):
                for key in (
                    "steps",
                    "dataset_records",
                    "first_loss",
                    "last_loss",
                ):
                    if key in training:
                        info[key] = training[key]

        if self.load_error:
            info["load_error"] = self.load_error

        return info

    @staticmethod
    def _extract_logits(output):
        if isinstance(output, dict):
            output = output.get("logits")
        elif isinstance(output, (tuple, list)):
            output = output[0]

        if not isinstance(output, torch.Tensor):
            raise TypeError("Model did not return a logits tensor")

        return output

    def _encode_prompt(self, messages):
        if not isinstance(messages, list) or not messages:
            raise ValueError("messages must be a non-empty array")

        lines = []
        for item in messages:
            if not isinstance(item, dict):
                continue

            role = str(item.get("role", "user")).lower()
            content = item.get("content", "")

            if not isinstance(content, str):
                raise ValueError("Message content must be text")

            if role == "system":
                lines.append("System: " + content)
            elif role == "assistant":
                lines.append("Assistant: " + content)
            elif role in ("user", "human"):
                lines.append("User: " + content)

        if not lines or not any(
            line.startswith("User: ") for line in lines
        ):
            raise ValueError("At least one user message is required")

        text = "\n".join(lines) + "\nAssistant:"
        ids = self.tokenizer.encode(
            text,
            add_bos=True,
            add_eos=False
        )

        if not isinstance(ids, (list, tuple)) or not ids:
            raise ValueError("Tokenizer returned an empty prompt")

        # Reserve at least one position for generated output.
        context = int(self.config["context_length"])
        ids = list(ids)[-(context - 1):]

        return ids

    @staticmethod
    def _decode_byte_tokens(token_ids):
        # V3 tokenizer IDs 4..259 represent raw UTF-8 bytes.
        raw = bytearray()
        for token_id in token_ids:
            token_id = int(token_id)
            if token_id >= 4:
                raw.append(token_id - 4)

        return raw.decode("utf-8", errors="replace").strip()

    @torch.inference_mode()
    def _generate(self, messages, max_tokens=48):
        if self.model is None:
            self.load_model(required=True)

        prompt_ids = self._encode_prompt(messages)
        context = int(self.config["context_length"])

        try:
            limit = max(1, min(int(max_tokens), 64, context - len(prompt_ids)))
        except (TypeError, ValueError):
            limit = min(48, context - len(prompt_ids))

        if limit <= 0:
            raise ValueError("No context space remains for generation")

        generated = []
        sequence = list(prompt_ids)

        for _ in range(limit):
            input_ids = torch.tensor(
                [sequence],
                dtype=torch.long,
                device=self.device
            )

            logits = self._extract_logits(self.model(input_ids))
            if logits.ndim != 3 or logits.shape[0] != 1:
                raise ValueError(
                    f"Unexpected logits shape: {tuple(logits.shape)}"
                )

            next_logits = logits[0, -1, :]

            if not torch.isfinite(next_logits).all().item():
                raise FloatingPointError("Non-finite generation logits")

            # Greedy decoding: deterministic and low-memory on Termux.
            next_id = int(torch.argmax(next_logits).item())

            if next_id in (0, 3):
                break
            if next_id < 0 or next_id >= 260:
                raise ValueError(f"Invalid generated token ID: {next_id}")

            generated.append(next_id)
            sequence.append(next_id)

            if len(sequence) >= context:
                break

        text = self._decode_byte_tokens(generated)
        if not text:
            raise RuntimeError(
                "The model generated no decodable response tokens"
            )

        return text, len(prompt_ids), len(generated)

    def chat_completion(
        self,
        messages=None,
        max_tokens=48,
        temperature=0.0,
        **kwargs
    ):
        if messages is None:
            messages = kwargs.get("messages")

        if not isinstance(messages, list):
            raise ValueError("messages is required")

        import time
        started = time.monotonic()

        reply, prompt_count, output_count = self._generate(
            messages,
            max_tokens=max_tokens
        )

        latency_ms = int((time.monotonic() - started) * 1000)

        return {
            "id": "lazaynova-native-v3",
            "object": "chat.completion",
            "model": "lazaynova-l3-v3",
            "choices": [{
                "index": 0,
                "message": {
                    "role": "assistant",
                    "content": reply
                },
                "finish_reason": "stop"
            }],
            "usage": {
                "prompt_tokens": prompt_count,
                "completion_tokens": output_count,
                "total_tokens": prompt_count + output_count
            },
            "latency_ms": latency_ms,
            "engine_status": self.model_status,
        }



    def route_request(self, prompt: str):
        """
        Compatibility entry point for legacy callers.
        Runs the actual native LAZAYNOVA L3 generator.
        It does not fabricate a response or call an external API.
        """
        if not isinstance(prompt, str):
            raise ValueError("prompt must be a string")

        if not prompt.strip():
            raise ValueError("prompt must not be empty")

        generated = self._generate(
            [{"role": "user", "content": prompt}],
            max_tokens=48,
        )

        return {
            "status": "ROUTED_LOCALLY",
            "routed_to": "LAZAYNOVA_L3",
            "result": generated,
        }


if __name__ == "__main__":
    gateway = InternalAIGateway()
    print(json.dumps(
        gateway.model_status_report(),
        ensure_ascii=False,
        indent=2
    ))
