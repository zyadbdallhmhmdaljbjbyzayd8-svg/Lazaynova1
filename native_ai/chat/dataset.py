"""Strict conversation parsing and assistant-only target encoding."""
import hashlib
import json
import random
from pathlib import Path

from modules.native_models.chat.tokenizer import ChatByteTokenizer


ALLOWED_ROLES = ("system", "user", "assistant")


def sha256_file(path):
    digest = hashlib.sha256()
    with Path(path).open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def validate_conversation(item, line_number=1):
    if not isinstance(item, dict) or set(item) != {"messages"}:
        raise ValueError(f"Invalid record schema at line {line_number}")

    messages = item["messages"]
    if not isinstance(messages, list) or len(messages) < 3:
        raise ValueError(f"Conversation too short at line {line_number}")

    normalized = []
    for msg in messages:
        if not isinstance(msg, dict) or set(msg) != {"role", "content"}:
            raise ValueError(f"Invalid message schema at line {line_number}")
        role, content = msg["role"], msg["content"]
        if role not in ALLOWED_ROLES:
            raise ValueError(f"Unsupported role at line {line_number}")
        if not isinstance(content, str) or not content.strip():
            raise ValueError(f"Empty or invalid content at line {line_number}")
        normalized.append({"role": role, "content": content.strip()})

    if normalized[0]["role"] != "system":
        raise ValueError("Conversation must begin with system")
    if len(normalized) < 3:
        raise ValueError("Conversation must contain a user and assistant")

    expected = "user"
    for msg in normalized[1:]:
        if msg["role"] != expected:
            raise ValueError("Messages must alternate user and assistant")
        expected = "assistant" if expected == "user" else "user"

    if normalized[-1]["role"] != "assistant":
        raise ValueError("Conversation must end with assistant")

    return {"messages": normalized}


def load_dataset(path, expected_sha256=None):
    path = Path(path)
    if not path.is_file():
        raise FileNotFoundError(path)

    actual = sha256_file(path)
    if expected_sha256 is not None and actual != expected_sha256:
        raise ValueError("Dataset SHA256 mismatch")

    records = []
    seen = set()
    with path.open(encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, 1):
            if not line.strip():
                raise ValueError(f"Blank line: {line_number}")
            item = validate_conversation(json.loads(line), line_number)
            identity = json.dumps(
                item, ensure_ascii=False, sort_keys=True
            )
            if identity in seen:
                raise ValueError(f"Duplicate conversation: {line_number}")
            seen.add(identity)
            records.append(item)

    if not records:
        raise ValueError("Dataset is empty")
    return records, actual


def encode_conversation(record, tokenizer=None):
    tokenizer = tokenizer or ChatByteTokenizer()
    record = validate_conversation(record)

    tokens = [tokenizer.BOS]
    assistant_positions = []

    for msg in record["messages"]:
        role = msg["role"]
        header = f"\n{role.capitalize()}:"
        tokens.extend(tokenizer.encode(header))

        content_ids = tokenizer.encode(msg["content"])
        if role == "assistant":
            first = len(tokens)
            tokens.extend(content_ids)
            assistant_positions.extend(
                range(first, len(tokens))
            )

            tokens.append(tokenizer.EOS)
            assistant_positions.append(len(tokens) - 1)
        else:
            tokens.extend(content_ids)

    inputs = tokens[:-1]
    labels = [tokenizer.PAD] * len(inputs)

    # Each label predicts the next token.
    # Only assistant response bytes and EOS are supervised.
    for position in assistant_positions:
        if position == 0:
            raise RuntimeError("Assistant target has no preceding input")
        labels[position - 1] = tokens[position]

    if len(inputs) != len(labels):
        raise RuntimeError("Input/target alignment failure")
    if not any(token != tokenizer.PAD for token in labels):
        raise ValueError("Conversation has no assistant targets")

    return inputs, labels


def split_records(records, seed=42, validation_ratio=0.2):
    if len(records) < 2:
        raise ValueError("At least two conversations are required")
    if not 0.0 < validation_ratio < 1.0:
        raise ValueError("Invalid validation ratio")

    indices = list(range(len(records)))
    random.Random(seed).shuffle(indices)
    count = max(1, round(len(indices) * validation_ratio))
    count = min(count, len(indices) - 1)
    val_ids = set(indices[:count])

    train = [r for i, r in enumerate(records) if i not in val_ids]
    validation = [r for i, r in enumerate(records) if i in val_ids]
    return train, validation
