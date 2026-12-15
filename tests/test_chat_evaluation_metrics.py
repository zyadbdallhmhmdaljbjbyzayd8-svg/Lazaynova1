import math

import pytest
import torch

from native_ai.chat.evaluation.metrics import (
    token_metrics,
    text_metrics,
)


def test_token_metrics_basic():
    logits = torch.tensor([[
        [0.0, 5.0, 1.0],
        [5.0, 0.0, 1.0],
        [0.0, 1.0, 5.0],
    ]])

    labels = torch.tensor([[1, 0, 2]])

    result = token_metrics(logits, labels)

    assert result["supervised_tokens"] == 2
    assert result["correct_tokens"] == 2
    assert result["token_accuracy"] == 1.0
    assert result["mean_loss"] > 0
    assert result["perplexity"] >= 1


def test_token_metrics_rejects_empty_targets():
    logits = torch.randn(1, 2, 4)
    labels = torch.zeros(1, 2, dtype=torch.long)

    with pytest.raises(ValueError, match="No supervised tokens"):
        token_metrics(logits, labels)


def test_token_metrics_rejects_non_finite_logits():
    logits = torch.randn(1, 2, 4)
    logits[0, 0, 0] = float("nan")
    labels = torch.tensor([[1, 2]])

    with pytest.raises(ValueError, match="Non-finite"):
        token_metrics(logits, labels)


def test_token_metrics_rejects_invalid_targets():
    logits = torch.randn(1, 2, 4)
    labels = torch.tensor([[1, 9]])

    with pytest.raises(ValueError, match="outside"):
        token_metrics(logits, labels)


def test_text_metrics_arabic_and_english():
    result = text_metrics("مرحبا Hello مرحبا")

    assert result["utf8_valid"] is True
    assert result["arabic_characters"] > 0
    assert result["latin_characters"] > 0
    assert result["word_count"] == 3
    assert result["repetition_ratio"] > 0


def test_text_metrics_empty_string():
    result = text_metrics("")

    assert result["utf8_valid"] is True
    assert result["word_count"] == 0
    assert result["repetition_ratio"] == 0.0


def test_text_metrics_rejects_non_string():
    with pytest.raises(TypeError):
        text_metrics(None)
