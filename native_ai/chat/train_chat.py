from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import random
import tempfile
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import torch

from native_ai.chat.checkpoint_manager import save_checkpoint
from modules.native_models.chat.model import LazaynovaChat
from modules.native_models.chat.tokenizer import ChatByteTokenizer
from native_ai.chat.dataset import (
    encode_conversation,
    load_dataset,
    split_records,
)

CONFIG_PATH = ROOT / "native_ai/chat/config.json"
MANIFEST_PATH = ROOT / "native_ai/chat/manifest.json"
DATASET_PATH = ROOT / "native_ai/datasets/sample_ar_v2.jsonl"
CHECKPOINT_PATH = ROOT / "native_ai/chat/checkpoints/native_chat_v1.pt"
CHECKPOINT_FORMAT = "LAZAYNOVA_NATIVE_CHAT_V1"


def read_json(path: Path) -> dict:
    with path.open("r", encoding="utf-8") as f:
        value = json.load(f)
    if not isinstance(value, dict):
        raise ValueError(f"Expected JSON object: {path}")
    return value


def load_prepared_data(config: dict):
    records, digest = load_dataset(str(DATASET_PATH))
    tokenizer = ChatByteTokenizer()

    encoded = [
        encode_conversation(record, tokenizer)
        for record in records
    ]

    if not encoded:
        raise ValueError("Dataset is empty")

    lengths = [len(item[0]) for item in encoded]
    if max(lengths) > int(config["context_length"]):
        raise ValueError("Dataset contains sequences over context limit")

    for ids, labels in encoded:
        if len(ids) != len(labels):
            raise ValueError("Input and label lengths differ")
        if not any(token != 0 for token in labels):
            raise ValueError("A conversation has no supervised targets")

    train_records, val_records = split_records(records, seed=42)
    if not train_records or not val_records:
        raise ValueError("Train/validation split is empty")

    return records, digest, encoded, train_records, val_records, lengths


def evaluate(model, encoded_records) -> float:
    was_training = model.training
    model.eval()

    weighted_loss = 0.0
    token_count = 0

    try:
        with torch.no_grad():
            for ids, labels in encoded_records:
                x = torch.tensor([ids], dtype=torch.long)
                y = torch.tensor([labels], dtype=torch.long)

                _, loss = model(x, y)

                count = sum(token != 0 for token in labels)
                if count <= 0 or not torch.isfinite(loss).item():
                    raise RuntimeError("Invalid validation loss")

                weighted_loss += float(loss.item()) * count
                token_count += count
    finally:
        model.train(was_training)

    if token_count == 0:
        raise RuntimeError("Validation has no supervised tokens")

    return weighted_loss / token_count


class TrainingApprovalError(RuntimeError):
    pass


def verify_training_approval(manifest: dict, digest: str) -> None:
    if manifest.get("model_track") != "native-chat-v1":
        raise TrainingApprovalError("Training blocked: wrong model track")

    if manifest.get("dataset_status") != "APPROVED":
        raise TrainingApprovalError("Training blocked: dataset is NOT_APPROVED")

    dataset = manifest.get("dataset")
    if not isinstance(dataset, dict):
        raise TrainingApprovalError("Training blocked: dataset metadata missing")

    if dataset.get("path") != "native_ai/datasets/sample_ar_v2.jsonl":
        raise TrainingApprovalError("Training blocked: dataset path mismatch")

    if dataset.get("sha256") != digest:
        raise TrainingApprovalError("Training blocked: dataset SHA256 mismatch")

    approval = manifest.get("approval")
    if not isinstance(approval, dict):
        raise TrainingApprovalError("Training blocked: approval record missing")

    required = (
        "source",
        "source_url",
        "license",
        "license_url",
    )
    for field in required:
        value = approval.get(field)
        if not isinstance(value, str) or not value.strip():
            raise TrainingApprovalError(f"Training blocked: missing {field}")

    for flag in (
        "user_approved",
        "source_verified",
        "license_verified",
    ):
        if approval.get(flag) is not True:
            raise TrainingApprovalError(f"Training blocked: {flag} is not true")

    for field in ("source_url", "license_url"):
        if not str(approval[field]).startswith("https://"):
            raise TrainingApprovalError(f"Training blocked: {field} must use HTTPS")


def save_checkpoint_safely(
    model: LazaynovaChat,
    config: dict,
    dataset_digest: str,
    metadata: dict,
) -> dict:
    """Save through the exclusive, verified checkpoint manager."""
    return save_checkpoint(
        path=CHECKPOINT_PATH,
        model=model,
        config=config,
        dataset_digest=dataset_digest,
        metadata=metadata,
        model_track="native-chat-v1",
        checkpoint_format=CHECKPOINT_FORMAT,
    )

def dry_run(config: dict, data) -> None:
    records, digest, encoded, train_records, val_records, lengths = data

    model = LazaynovaChat(config)
    longest = max(encoded, key=lambda item: len(item[0]))

    x = torch.tensor([longest[0]], dtype=torch.long)
    y = torch.tensor([longest[1]], dtype=torch.long)

    model.eval()
    with torch.no_grad():
        logits, loss = model(x, y)

    if not torch.isfinite(loss).item():
        raise RuntimeError("Dry-run produced non-finite loss")

    if logits.shape != (1, len(longest[0]), int(config["vocab_size"])):
        raise RuntimeError("Unexpected logits shape")

    print("MODE: DRY-RUN")
    print("DATASET SHA256:", digest)
    print("RECORDS:", len(records))
    print("TRAIN / VALIDATION:", len(train_records), "/", len(val_records))
    print("MAX TOKENS:", max(lengths))
    print("CONTEXT:", config["context_length"])
    print("PARAMETERS:", model.parameter_count())
    print("LONGEST SAMPLE FORWARD: PASSED")
    print("INITIAL LOSS:", round(float(loss.item()), 6))
    print("CHECKPOINT CREATED: NO")
    print("TRAINING STARTED: NO")


def train(
    config: dict,
    manifest: dict,
    data,
    max_steps: int,
    eval_interval: int,
    patience: int,
    learning_rate: float,
) -> None:
    records, digest, encoded, train_records, val_records, lengths = data

    # Approval is checked before optimizer creation or any training step.
    verify_training_approval(manifest, digest)

    if CHECKPOINT_PATH.exists():
        raise FileExistsError("Checkpoint already exists; refusing overwrite")

    random.seed(42)
    torch.manual_seed(42)
    torch.set_num_threads(2)

    tokenizer = ChatByteTokenizer()
    train_encoded = [
        encode_conversation(record, tokenizer)
        for record in train_records
    ]
    val_encoded = [
        encode_conversation(record, tokenizer)
        for record in val_records
    ]

    model = LazaynovaChat(config).cpu()
    optimizer = torch.optim.AdamW(
        model.parameters(),
        lr=learning_rate,
        weight_decay=0.01,
    )

    best_loss = math.inf
    best_state = None
    stale_evaluations = 0
    history = []
    rng = random.Random(42)

    print("TRAINING APPROVED")
    print("MAX STEPS:", max_steps)
    print("TRAIN RECORDS:", len(train_encoded))
    print("VALIDATION RECORDS:", len(val_encoded))

    for step in range(1, max_steps + 1):
        model.train()
        ids, labels = rng.choice(train_encoded)

        x = torch.tensor([ids], dtype=torch.long)
        y = torch.tensor([labels], dtype=torch.long)

        optimizer.zero_grad(set_to_none=True)
        _, loss = model(x, y)

        if not torch.isfinite(loss).item():
            raise RuntimeError(f"Non-finite training loss at step {step}")

        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()

        if step % eval_interval == 0 or step == max_steps:
            val_loss = evaluate(model, val_encoded)
            train_loss = float(loss.item())

            history.append({
                "step": step,
                "train_loss": train_loss,
                "validation_loss": val_loss,
            })

            print(
                f"STEP {step} | "
                f"TRAIN {train_loss:.6f} | "
                f"VALIDATION {val_loss:.6f}"
            )

            if val_loss < best_loss:
                best_loss = val_loss
                best_state = {
                    key: value.detach().cpu().clone()
                    for key, value in model.state_dict().items()
                }
                stale_evaluations = 0
            else:
                stale_evaluations += 1

            if stale_evaluations >= patience:
                print("EARLY STOPPING")
                break

    if best_state is None:
        raise RuntimeError("No valid checkpoint candidate was produced")

    model.load_state_dict(best_state)

    metadata = {
        "steps_completed": step,
        "best_validation_loss": best_loss,
        "seed": 42,
        "optimizer": "AdamW",
        "device": "cpu",
        "history": history,
    }

    save_checkpoint_safely(model, config, digest, metadata)

    print("TRAINING FINISHED")
    print("BEST VALIDATION LOSS:", round(best_loss, 6))
    print("CHECKPOINT:", CHECKPOINT_PATH)
    print("MANIFEST: unchanged; requires separate review")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="LAZAYNOVA native CHAT trainer"
    )
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--dry-run", action="store_true")
    mode.add_argument("--train", action="store_true")

    parser.add_argument("--max-steps", type=int, default=300)
    parser.add_argument("--eval-interval", type=int, default=25)
    parser.add_argument("--patience", type=int, default=5)
    parser.add_argument("--learning-rate", type=float, default=0.0003)

    args = parser.parse_args()

    if args.max_steps <= 0 or args.eval_interval <= 0 or args.patience <= 0:
        raise SystemExit("Training arguments must be positive")

    if not 0 < args.learning_rate <= 0.001:
        raise SystemExit("Learning rate must be in (0, 0.001]")

    config = read_json(CONFIG_PATH)
    manifest = read_json(MANIFEST_PATH)

    if config.get("model_track") != "native-chat-v1":
        raise SystemExit("Wrong model track")

    if config.get("external_weights") is not False:
        raise SystemExit("External weights must remain disabled")

    if config.get("external_ai_apis") is not False:
        raise SystemExit("External AI APIs must remain disabled")

    if config.get("initialization") != "random":
        raise SystemExit("Expected random initialization")

    data = load_prepared_data(config)

    if args.dry_run:
        dry_run(config, data)
        return

    try:
        train(
            config=config,
            manifest=manifest,
            data=data,
            max_steps=args.max_steps,
            eval_interval=args.eval_interval,
            patience=args.patience,
            learning_rate=args.learning_rate,
        )
    except TrainingApprovalError as exc:
        print(f"TRAINING_BLOCKED: {exc}", file=sys.stderr)
        return 2

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
