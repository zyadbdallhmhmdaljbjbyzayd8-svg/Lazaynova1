import unittest

from modules.native_models.chat.tokenizer import ChatByteTokenizer
from native_ai.chat.dataset import (
    encode_conversation, split_records, validate_conversation,
)


def sample(question="ما معنى البرمجة؟", answer="كتابة تعليمات للحاسوب."):
    return {"messages": [
        {"role": "system", "content": "أجب بوضوح."},
        {"role": "user", "content": question},
        {"role": "assistant", "content": answer},
    ]}


class ChatDatasetTests(unittest.TestCase):
    def test_valid_conversation(self):
        self.assertEqual(len(validate_conversation(sample())["messages"]), 3)

    def test_rejects_wrong_role_order(self):
        bad = {"messages": [
            {"role": "system", "content": "system"},
            {"role": "assistant", "content": "answer"},
            {"role": "user", "content": "question"},
        ]}
        with self.assertRaises(ValueError):
            validate_conversation(bad)

    def test_assistant_only_targets(self):
        tok = ChatByteTokenizer()
        x, y = encode_conversation(sample(), tok)
        valid = [i for i, token in enumerate(y) if token != tok.PAD]
        self.assertTrue(valid)
        self.assertEqual(y[valid[-1]], tok.EOS)
        self.assertTrue(all(y[i] == tok.PAD for i in range(valid[0])))

    def test_split_is_deterministic_and_disjoint(self):
        records = [sample(f"Q{i}", f"A{i}") for i in range(10)]
        a = split_records(records, seed=17)
        b = split_records(records, seed=17)
        self.assertEqual(a, b)
        self.assertEqual(len(a[0]) + len(a[1]), 10)
        self.assertFalse({id(x) for x in a[0]} & {id(x) for x in a[1]})

    def test_rejects_empty_dataset_record(self):
        with self.assertRaises(ValueError):
            validate_conversation({"messages": []})


if __name__ == "__main__":
    unittest.main()
