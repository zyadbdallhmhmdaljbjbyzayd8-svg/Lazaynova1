import json
import tempfile
import unittest
from pathlib import Path

import torch

from modules.native_models.chat.model import LazaynovaChat
from native_ai.chat.checkpoint_manager import (
    load_checkpoint,
    save_checkpoint,
)


class NativeChatCheckpointTests(unittest.TestCase):
    def setUp(self):
        config_path = Path("native_ai/chat/config.json")
        self.config = json.loads(
            config_path.read_text(encoding="utf-8")
        )
        self.model = LazaynovaChat(self.config)
        self.digest = "c" * 64
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / "native-chat-test.pt"

    def tearDown(self):
        self.temp.cleanup()

    def save(self):
        return save_checkpoint(
            path=self.path,
            model=self.model,
            config=self.config,
            dataset_digest=self.digest,
            metadata={"step": 7, "validation_loss": 2.5},
            model_track="native-chat-v1",
            checkpoint_format="LAZAYNOVA_NATIVE_CHAT_V1",
        )

    def test_native_chat_checkpoint_round_trip(self):
        original = {
            key: value.detach().clone()
            for key, value in self.model.state_dict().items()
        }

        result = self.save()
        self.assertTrue(result["verified"])

        with torch.no_grad():
            for parameter in self.model.parameters():
                parameter.zero_()

        info = load_checkpoint(
            self.path,
            self.model,
            expected_config=self.config,
            expected_digest=self.digest,
            expected_track="native-chat-v1",
            expected_format="LAZAYNOVA_NATIVE_CHAT_V1",
        )

        self.assertEqual(info["metadata"]["step"], 7)
        self.assertEqual(info["model_track"], "native-chat-v1")

        for key, value in self.model.state_dict().items():
            self.assertTrue(torch.equal(value, original[key]), key)

        self.assertIs(
            self.model.lm_head.weight,
            self.model.token_embedding.weight,
        )

    def test_native_chat_checkpoint_refuses_overwrite(self):
        self.save()
        before = self.path.read_bytes()

        with self.assertRaises(FileExistsError):
            self.save()

        self.assertEqual(self.path.read_bytes(), before)

    def test_native_chat_checkpoint_rejects_wrong_config(self):
        self.save()
        wrong_config = dict(self.config)
        wrong_config["context_length"] += 1

        with self.assertRaises(ValueError):
            load_checkpoint(
                self.path,
                self.model,
                expected_config=wrong_config,
            )


if __name__ == "__main__":
    unittest.main()
