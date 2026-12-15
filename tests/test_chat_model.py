import json
import unittest
from pathlib import Path

import torch

from modules.native_models.chat.model import LazaynovaChat
from modules.native_models.chat.tokenizer import ChatByteTokenizer


ROOT = Path(__file__).resolve().parents[1]


class ChatModelTests(unittest.TestCase):
    def setUp(self):
        self.config = json.loads(
            (ROOT / "native_ai/chat/config.json").read_text(encoding="utf-8")
        )

    def test_tokenizer_arabic_english_emoji(self):
        tok = ChatByteTokenizer()
        text = "مرحبا LAZAYNOVA 🌍"
        ids = tok.encode(text, add_bos=True, add_eos=True)
        self.assertEqual(ids[0], tok.BOS)
        self.assertEqual(ids[-1], tok.EOS)
        self.assertEqual(tok.decode(ids), text)
        self.assertEqual(tok.VOCAB_SIZE, 260)

    def test_model_forward_and_loss(self):
        model = LazaynovaChat(self.config)
        x = torch.tensor([[2, 10, 11, 12]])
        y = torch.tensor([[0, 0, 12, 13]])
        logits, loss = model(x, y)
        self.assertEqual(tuple(logits.shape), (1, 4, 260))
        self.assertTrue(torch.isfinite(loss).item())

    def test_future_tokens_do_not_change_earlier_logits(self):
        model = LazaynovaChat(self.config).eval()
        first = torch.tensor([[2, 10, 11, 12]])
        changed = torch.tensor([[2, 10, 11, 30]])
        with torch.no_grad():
            a, _ = model(first)
            b, _ = model(changed)
        self.assertTrue(torch.allclose(a[:, :3], b[:, :3], atol=1e-6))

    def test_context_limit(self):
        model = LazaynovaChat(self.config)
        x = torch.ones((1, self.config["context_length"] + 1), dtype=torch.long)
        with self.assertRaises(ValueError):
            model(x)

    def test_parameter_count_is_finite(self):
        model = LazaynovaChat(self.config)
        self.assertGreater(model.parameter_count(), 0)


if __name__ == "__main__":
    unittest.main()
