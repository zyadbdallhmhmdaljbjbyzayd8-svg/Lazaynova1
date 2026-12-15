import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path

import torch
from torch import nn

from native_ai.chat.checkpoint_manager import (
    load_checkpoint,
    save_checkpoint,
)


class CheckpointManagerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / "model.pt"
        self.model = nn.Linear(4, 3)
        self.config = {"d_model": 4, "vocab_size": 3}
        self.digest = "a" * 64
        self.metadata = {"step": 12, "validation_loss": 1.25}

    def tearDown(self):
        self.temp.cleanup()

    def save(self):
        return save_checkpoint(
            self.path,
            self.model,
            self.config,
            self.digest,
            self.metadata,
            "native-chat-test",
            "TEST_CHECKPOINT_V1",
        )

    def test_save_and_restore(self):
        result = self.save()
        self.assertTrue(result["verified"])
        self.assertEqual(len(result["sha256"]), 64)

        original = {
            key: value.detach().clone()
            for key, value in self.model.state_dict().items()
        }

        with torch.no_grad():
            for parameter in self.model.parameters():
                parameter.zero_()

        info = load_checkpoint(
            self.path,
            self.model,
            expected_config=self.config,
            expected_digest=self.digest,
            expected_track="native-chat-test",
            expected_format="TEST_CHECKPOINT_V1",
        )

        self.assertEqual(info["metadata"], self.metadata)
        for key, value in self.model.state_dict().items():
            self.assertTrue(torch.equal(value, original[key]))

    def test_refuses_to_overwrite_existing_file(self):
        self.save()
        before = self.path.read_bytes()

        with self.assertRaises(FileExistsError):
            self.save()

        self.assertEqual(self.path.read_bytes(), before)

    def test_rejects_wrong_dataset_digest(self):
        self.save()
        with self.assertRaises(ValueError):
            load_checkpoint(
                self.path,
                self.model,
                expected_digest="b" * 64,
            )

    def test_rejects_wrong_model_shape_without_mutation(self):
        self.save()
        other = nn.Linear(5, 3)
        before = {
            key: value.detach().clone()
            for key, value in other.state_dict().items()
        }

        with self.assertRaises(ValueError):
            load_checkpoint(self.path, other)

        for key, value in other.state_dict().items():
            self.assertTrue(torch.equal(value, before[key]))

    def test_publish_failure_cleans_own_temporary_file(self):
        with patch(
            "native_ai.chat.checkpoint_manager._rename_noreplace",
            side_effect=OSError("simulated publication failure"),
        ):
            with self.assertRaises(OSError):
                self.save()

        self.assertFalse(self.path.exists())
        leftovers = list(
            self.path.parent.glob(f".{self.path.name}.*.tmp")
        )
        self.assertEqual(leftovers, [])

    def test_rejects_corrupted_file(self):
        self.path.write_bytes(b"not a checkpoint")
        with self.assertRaises(Exception):
            load_checkpoint(self.path, self.model)


if __name__ == "__main__":
    unittest.main()
