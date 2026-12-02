from __future__ import annotations

import hashlib
import json
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(".")
OUT_DIR = ROOT / "native_ai/tokenizers/l3_subword_v1"

CANDIDATE_CORPORA = [
    ROOT / "native_ai/datasets/v11_unified/l3_unified_v11.jsonl",
    ROOT / "native_ai/datasets/v10_rich/l3_rich_domain_v10.jsonl",
    ROOT / "native_ai/datasets/v9_custom/store_and_system_v9.jsonl",
    ROOT / "native_ai/datasets/v8_dedup/corpus_dedup_v8.jsonl",
    ROOT / "native_ai/datasets/v7_synthetic/trilingual_code_v7.jsonl",
    ROOT / "native_ai/datasets/v6_expanded/expanded_trilingual_code.jsonl",
    ROOT / "native_ai/datasets/v5_seed/seed_trilingual_code.jsonl",
    ROOT / "native_ai/datasets/sample_ar.jsonl",
    ROOT / "native_ai/datasets/sample_ar_v2.jsonl",
    ROOT / "native_ai/datasets/sample_ar_v3.jsonl",
]

SPECIAL_TOKENS = ["<pad>", "<unk>", "<bos>", "<eos>", "<sep>"]


def extract_texts_from_jsonl(path: Path) -> list[str]:
    texts: list[str] = []
    if not path.is_file():
        return texts
    for raw in path.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = raw.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
        except Exception:
            continue
        if isinstance(obj, dict):
            parts = [
                str(obj.get(k) or "").strip()
                for k in ("prompt", "instruction", "input", "question", "response", "output", "answer", "completion", "code", "text")
                if obj.get(k)
            ]
            merged = "\n".join(p for p in parts if p)
            if merged:
                texts.append(merged)
    return texts


def tokenize_pre_units(text: str) -> list[str]:
    """تقسيم مبدئي يحافظ على الكلمات العربية والإنجليزية والرموز البرمجية والأرقام."""
    return re.findall(r"[\u0600-\u06FF]+|[A-Za-z_][A-Za-z0-9_]*|\d+|[^\s\w\u0600-\u06FF]+|\s+", text)


def train_bpe(texts: list[str], vocab_size: int = 1024) -> tuple[list[str], list[tuple[str, str]], dict[str, int]]:
    unit_freqs: Counter[tuple[str, ...]] = Counter()
    base_chars: Counter[str] = Counter()

    for t in texts:
        for tok in tokenize_pre_units(t):
            # نحول كل وحدة إلى قائمة محارف مع علامة نهاية وحدة لتجنب دمج عابر للحدود غير المرغوبة
            chars = list(tok)
            if not chars:
                continue
            seq = tuple(chars[:-1] + [chars[-1] + "</w>"])
            unit_freqs[seq] += 1
            for ch in seq:
                base_chars[ch] += unit_freqs[seq]

    vocab: list[str] = list(SPECIAL_TOKENS)
    seen_vocab = set(vocab)
    for ch, _ in base_chars.most_common():
        if ch not in seen_vocab:
            seen_vocab.add(ch)
            vocab.append(ch)

    merges: list[tuple[str, str]] = []
    working_freqs = dict(unit_freqs)

    while len(vocab) < vocab_size:
        pair_counts: Counter[tuple[str, str]] = Counter()
        for seq, freq in working_freqs.items():
            if len(seq) < 2:
                continue
            for i in range(len(seq) - 1):
                pair_counts[(seq[i], seq[i + 1])] += freq

        if not pair_counts:
            break

        (best_a, best_b), best_count = pair_counts.most_common(1)[0]
        if best_count < 2:
            break

        merged_sym = f"{best_a}{best_b}"
        merges.append((best_a, best_b))
        if merged_sym not in seen_vocab:
            seen_vocab.add(merged_sym)
            vocab.append(merged_sym)

        new_freqs: Counter[tuple[str, ...]] = Counter()
        for seq, freq in working_freqs.items():
            if len(seq) < 2:
                new_freqs[seq] += freq
                continue
            merged_seq: list[str] = []
            i = 0
            while i < len(seq):
                if i < len(seq) - 1 and seq[i] == best_a and seq[i + 1] == best_b:
                    merged_seq.append(merged_sym)
                    i += 2
                else:
                    merged_seq.append(seq[i])
                    i += 1
            new_freqs[tuple(merged_seq)] += freq
        working_freqs = new_freqs

    token_to_id = {tok: idx for idx, tok in enumerate(vocab)}
    return vocab, merges, token_to_id


def encode_sample(text: str, merges: list[tuple[str, str]], token_to_id: dict[str, int]) -> list[int]:
    merge_rank = {pair: idx for idx, pair in enumerate(merges)}
    unk_id = token_to_id["<unk>"]
    ids: list[int] = []

    for tok in tokenize_pre_units(text):
        chars = list(tok)
        if not chars:
            continue
        symbols = chars[:-1] + [chars[-1] + "</w>"]
        while len(symbols) >= 2:
            candidates = [
                (merge_rank[(symbols[i], symbols[i + 1])], i)
                for i in range(len(symbols) - 1)
                if (symbols[i], symbols[i + 1]) in merge_rank
            ]
            if not candidates:
                break
            _, best_idx = min(candidates, key=lambda item: item[0])
            symbols[best_idx : best_idx + 2] = [f"{symbols[best_idx]}{symbols[best_idx + 1]}"]
        for sym in symbols:
            ids.append(token_to_id.get(sym, unk_id))
    return ids


def decode_sample(ids: list[int], id_to_token: dict[int, str]) -> str:
    pieces: list[str] = []
    for idx in ids:
        tok = id_to_token.get(idx, "")
        if tok in SPECIAL_TOKENS or not tok:
            continue
        if tok.endswith("</w>"):
            pieces.append(tok[:-4])
        else:
            pieces.append(tok)
    return "".join(pieces)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    used_files: list[str] = []
    all_texts: list[str] = []

    for p in CANDIDATE_CORPORA:
        if p.is_file():
            used_files.append(str(p))
            all_texts.extend(extract_texts_from_jsonl(p))

    if not all_texts:
        raise RuntimeError("No text records found in candidate L3 datasets.")

    vocab, merges, token_to_id = train_bpe(all_texts, vocab_size=1024)
    id_to_token = {idx: tok for tok, idx in token_to_id.items()}

    vocab_path = OUT_DIR / "vocab.json"
    merges_path = OUT_DIR / "merges.json"
    meta_path = OUT_DIR / "tokenizer_meta.json"

    vocab_path.write_text(json.dumps(token_to_id, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    merges_path.write_text(json.dumps(merges, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    sample_in = "مرحبا بك في نظام لازينوفا def calc_due(amount: float):"
    sample_ids = encode_sample(sample_in, merges, token_to_id)
    sample_out = decode_sample(sample_ids, id_to_token)

    sha_vocab = hashlib.sha256(vocab_path.read_bytes()).hexdigest()
    sha_merges = hashlib.sha256(merges_path.read_bytes()).hexdigest()

    meta = {
        "tokenizer_id": "l3-subword-bpe-v1",
        "created_utc": datetime.now(timezone.utc).isoformat(),
        "output_dir": str(OUT_DIR),
        "corpora_used": used_files,
        "source_records_count": len(all_texts),
        "vocab_size": len(vocab),
        "merges_count": len(merges),
        "special_tokens": SPECIAL_TOKENS,
        "sha256_vocab": sha_vocab,
        "sha256_merges": sha_merges,
        "roundtrip_check": {
            "input": sample_in,
            "token_count": len(sample_ids),
            "decoded": sample_out,
        },
    }
    meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(meta, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
