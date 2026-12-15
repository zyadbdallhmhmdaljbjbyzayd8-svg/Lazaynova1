import contextlib
import io
import sys
import unittest
from unittest.mock import patch

from native_ai.chat.train_chat import main


class TrainingGateCliTests(unittest.TestCase):
    def test_unapproved_dataset_returns_clean_blocked_status(self):
        output = io.StringIO()

        with patch.object(
            sys,
            "argv",
            [
                "train_chat.py",
                "--train",
                "--max-steps",
                "1",
                "--eval-interval",
                "1",
                "--patience",
                "1",
            ],
        ):
            with contextlib.redirect_stderr(output):
                result = main()

        self.assertEqual(result, 2)
        self.assertIn("TRAINING_BLOCKED:", output.getvalue())
        self.assertIn("NOT_APPROVED", output.getvalue())
        self.assertNotIn("Traceback", output.getvalue())


if __name__ == "__main__":
    unittest.main()
