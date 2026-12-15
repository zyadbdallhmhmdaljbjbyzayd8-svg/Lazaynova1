import json
import unittest
from pathlib import Path
from unittest import mock

import torch.nn as nn

from modules.native_models.chat.model import LazaynovaChat


class ChatInitializationTests(unittest.TestCase):
    def setUp(self):
        config_path = Path("native_ai/chat/config.json")
        self.config = json.loads(config_path.read_text(encoding="utf-8"))

    def test_embedding_module_initialized_once_by_custom_initializer(self):
        original = LazaynovaChat._init_weights
        visited = []

        def tracked(module):
            if isinstance(module, nn.Embedding):
                visited.append(id(module))
            return original(module)

        with mock.patch.object(
            LazaynovaChat,
            "_init_weights",
            staticmethod(tracked),
        ):
            model = LazaynovaChat(self.config)

        self.assertEqual(
            visited.count(id(model.token_embedding)),
            1,
        )

    def test_lm_head_and_token_embedding_share_same_parameter(self):
        model = LazaynovaChat(self.config)

        self.assertIs(
            model.lm_head.weight,
            model.token_embedding.weight,
        )

    def test_tied_weight_is_registered_once_in_parameters(self):
        model = LazaynovaChat(self.config)
        parameter_ids = [id(p) for p in model.parameters()]

        self.assertEqual(
            parameter_ids.count(id(model.token_embedding.weight)),
            1,
        )


if __name__ == "__main__":
    unittest.main()
