"""Deterministic, dependency-light evaluation metrics."""

import math
import torch


def token_metrics(logits, labels, pad_id=0):
    if logits.ndim != 3:
        raise ValueError("logits must have shape [batch, sequence, vocab]")

    if labels.ndim != 2 or labels.shape != logits.shape[:2]:
        raise ValueError("labels shape must match logits batch and sequence")

    if not isinstance(pad_id, int) or pad_id < 0:
        raise ValueError("pad_id must be a non-negative integer")

    valid = labels.ne(pad_id)
    count = int(valid.sum().item())

    if count == 0:
        raise ValueError("No supervised tokens")

    if not torch.isfinite(logits).all().item():
        raise ValueError("Non-finite logits")

    targets = labels[valid]

    if targets.min().item() < 0 or targets.max().item() >= logits.size(-1):
        raise ValueError("Target outside logits vocabulary")

    predictions = logits.argmax(dim=-1)
    correct = int((predictions[valid] == targets).sum().item())

    selected = logits[valid].float()
    log_probs = torch.log_softmax(selected, dim=-1)
    nll = -log_probs.gather(
        1, targets.unsqueeze(1)
    ).sum().item()

    mean_loss = nll / count

    return {
        "supervised_tokens": count,
        "correct_tokens": correct,
        "token_accuracy": correct / count,
        "negative_log_likelihood": nll,
        "mean_loss": mean_loss,
        "perplexity": (
            math.exp(mean_loss)
            if mean_loss < 700
            else None
        ),
    }


def text_metrics(text):
    if not isinstance(text, str):
        raise TypeError("text must be str")

    encoded = text.encode("utf-8", errors="strict")
    decoded = encoded.decode("utf-8", errors="strict")

    tokens = text.split()
    unique = set(tokens)

    repetition_ratio = (
        1.0 - len(unique) / len(tokens)
        if tokens else 0.0
    )

    arabic_chars = sum(
        0x0600 <= ord(char) <= 0x06FF
        for char in text
    )

    latin_chars = sum(
        ("a" <= char.lower() <= "z")
        for char in text
    )

    return {
        "utf8_valid": decoded == text,
        "characters": len(text),
        "utf8_bytes": len(encoded),
        "word_count": len(tokens),
        "unique_word_count": len(unique),
        "repetition_ratio": repetition_ratio,
        "arabic_characters": arabic_chars,
        "latin_characters": latin_chars,
    }
