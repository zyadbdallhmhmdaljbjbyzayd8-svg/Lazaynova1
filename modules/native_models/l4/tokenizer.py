"""Isolated LAZAYNOVA byte-level BPE tokenizer candidate.

This candidate is for testing only. It does not replace the repository
implementation.

ID layout:
    0..255  raw UTF-8 bytes
    256     explicit normalized space
    257..   BPE merges in training order
"""

import json
from collections import Counter
from pathlib import Path


SPACE_ID = 256
MERGE_BASE = 257


class BPETokenizer:
    def __init__(self, vocab=None, merges=None):
        if vocab is None:
            self.vocab = {f"<b{i}>": i for i in range(256)}
            self.vocab["<sp>"] = SPACE_ID
        else:
            if not isinstance(vocab, dict):
                raise TypeError("vocab must be a dict")
            self.vocab = {str(k): int(v) for k, v in vocab.items()}

        self.merges = []
        for merge in merges or []:
            if not isinstance(merge, (list, tuple)) or len(merge) != 2:
                raise ValueError("each merge must contain exactly two IDs")
            self.merges.append((int(merge[0]), int(merge[1])))

        self._rebuild_indexes()
        self.validate()

    def _rebuild_indexes(self):
        self._inv = {token_id: name for name, token_id in self.vocab.items()}
        self._merge_lookup = {
            pair: MERGE_BASE + index
            for index, pair in enumerate(self.merges)
        }

    def validate(self):
        required_ids = set(range(257))
        actual_ids = set(self.vocab.values())

        if not required_ids.issubset(actual_ids):
            missing = sorted(required_ids - actual_ids)
            raise ValueError(f"missing base IDs: {missing[:10]}")

        expected_ids = set(range(MERGE_BASE + len(self.merges)))
        if actual_ids != expected_ids:
            missing = sorted(expected_ids - actual_ids)
            extra = sorted(actual_ids - expected_ids)
            raise ValueError(
                f"vocab IDs are not contiguous; missing={missing[:10]} "
                f"extra={extra[:10]}"
            )

        if len(actual_ids) != len(self.vocab):
            raise ValueError("duplicate token IDs in vocab")

        seen_pairs = set()
        for index, pair in enumerate(self.merges):
            merge_id = MERGE_BASE + index
            a, b = pair

            if pair in seen_pairs:
                raise ValueError(f"duplicate merge pair at ID {merge_id}: {pair}")
            seen_pairs.add(pair)

            if a < 0 or b < 0:
                raise ValueError(f"negative merge reference at ID {merge_id}")

            if a >= merge_id or b >= merge_id:
                raise ValueError(
                    f"forward or self merge reference at ID {merge_id}: {pair}"
                )

            if a == SPACE_ID or b == SPACE_ID:
                raise ValueError(
                    f"SPACE_ID must not be part of a word merge: {pair}"
                )

        return True

    @staticmethod
    def _apply_merge_once(sequence, a, b, merge_id):
        output = []
        index = 0

        while index < len(sequence):
            if (
                index + 1 < len(sequence)
                and sequence[index] == a
                and sequence[index + 1] == b
            ):
                output.append(merge_id)
                index += 2
            else:
                output.append(sequence[index])
                index += 1

        return tuple(output)

    def train(self, texts, target_vocab=2048, min_freq=2):
        target_vocab = int(target_vocab)
        min_freq = int(min_freq)

        if target_vocab <= MERGE_BASE:
            raise ValueError(f"target_vocab must be greater than {MERGE_BASE}")
        if min_freq < 1:
            raise ValueError("min_freq must be at least 1")

        self.vocab = {f"<b{i}>": i for i in range(256)}
        self.vocab["<sp>"] = SPACE_ID
        self.merges = []
        self._rebuild_indexes()

        # Train only on individual non-space words. SPACE_ID is inserted by
        # encode(), so allowing BPE to merge it here would create merges that
        # encode_word() can never apply consistently.
        words = Counter()

        for text in texts:
            if not isinstance(text, str):
                continue

            normalized = " ".join(text.split())
            if not normalized:
                continue

            for word in normalized.split(" "):
                encoded = tuple(word.encode("utf-8"))
                if encoded:
                    words[encoded] += 1

        next_id = MERGE_BASE

        while next_id < target_vocab:
            pair_counts = Counter()

            for word, frequency in words.items():
                for index in range(len(word) - 1):
                    pair_counts[(word[index], word[index + 1])] += frequency

            if not pair_counts:
                break

            (a, b), count = pair_counts.most_common(1)[0]

            if count < min_freq:
                break

            merge_id = next_id

            if a >= merge_id or b >= merge_id:
                raise RuntimeError(
                    f"invalid training merge reference for {merge_id}: {(a, b)}"
                )

            if a == SPACE_ID or b == SPACE_ID:
                raise RuntimeError("SPACE_ID unexpectedly entered BPE training")

            self.merges.append((a, b))
            self.vocab[f"<m{merge_id}:{a}_{b}>"] = merge_id

            new_words = Counter()
            for word, frequency in words.items():
                merged = self._apply_merge_once(
                    word, a, b, merge_id
                )
                new_words[merged] += frequency

            words = new_words
            next_id += 1
            self._rebuild_indexes()

        self.validate()
        return self

    def _encode_word(self, word_bytes):
        tokens = tuple(word_bytes)

        for index, (a, b) in enumerate(self.merges):
            merge_id = MERGE_BASE + index
            tokens = self._apply_merge_once(tokens, a, b, merge_id)

        return list(tokens)

    def encode(self, text):
        if not isinstance(text, str):
            raise TypeError("text must be str")

        normalized = " ".join(text.split())
        if not normalized:
            return []

        output = []
        words = normalized.split(" ")

        for index, word in enumerate(words):
            output.extend(self._encode_word(word.encode("utf-8")))
            if index + 1 < len(words):
                output.append(SPACE_ID)

        if any(token_id < 0 or token_id >= self.vocab_size
               for token_id in output):
            raise RuntimeError("encode produced an out-of-range token ID")

        return output

    def _decode_id(self, token_id, active=None):
        token_id = int(token_id)

        if 0 <= token_id <= 255:
            return bytes([token_id])

        if token_id == SPACE_ID:
            return b" "

        if token_id < MERGE_BASE or token_id >= self.vocab_size:
            raise ValueError(f"unknown token ID: {token_id}")

        if active is None:
            active = set()

        if token_id in active:
            raise ValueError(f"cyclic merge detected at token ID {token_id}")

        active.add(token_id)

        merge_index = token_id - MERGE_BASE
        a, b = self.merges[merge_index]

        result = (
            self._decode_id(a, active)
            + self._decode_id(b, active)
        )

        active.remove(token_id)
        return result

    def decode(self, ids):
        if ids is None:
            raise TypeError("ids must be an iterable")

        buffer = bytearray()

        for token_id in ids:
            buffer.extend(self._decode_id(int(token_id)))

        return buffer.decode("utf-8", errors="strict")

    def save(self, path):
        self.validate()

        destination = Path(path)
        destination.write_text(
            json.dumps(
                {
                    "schema": 1,
                    "type": "lazaynova_byte_bpe",
                    "space_id": SPACE_ID,
                    "merge_base": MERGE_BASE,
                    "vocab": self.vocab,
                    "merges": [list(pair) for pair in self.merges],
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )

    @classmethod
    def load(cls, path):
        data = json.loads(Path(path).read_text(encoding="utf-8"))

        if not isinstance(data, dict):
            raise ValueError("tokenizer file root must be an object")

        if data.get("schema", 1) != 1:
            raise ValueError("unsupported tokenizer schema")

        if data.get("space_id", SPACE_ID) != SPACE_ID:
            raise ValueError("incompatible SPACE_ID")

        if data.get("merge_base", MERGE_BASE) != MERGE_BASE:
            raise ValueError("incompatible MERGE_BASE")

        if "vocab" not in data or "merges" not in data:
            raise ValueError("tokenizer file is missing vocab or merges")

        return cls(vocab=data["vocab"], merges=data["merges"])

    @property
    def vocab_size(self):
        return len(self.vocab)
