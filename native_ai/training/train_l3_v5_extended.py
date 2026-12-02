import argparse
import hashlib
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import torch
import torch.nn.functional as F
from modules.native_models.l3.model import LazaynovaL3


def load_texts(data_path: Path) -> list[str]:
    if not data_path.exists():
        raise FileNotFoundError(f"Data path not found: {data_path}")
    texts: list[str] = []
    if data_path.is_file():
        files = [data_path]
    else:
        files = sorted(list(data_path.rglob("*.jsonl")) + list(data_path.rglob("*.txt")))

    for fp in files:
        if fp.suffix == ".jsonl":
            for line in fp.read_text(encoding="utf-8", errors="ignore").splitlines():
                line = line.strip()
                if not line:
                    continue
                try:
                    obj = json.loads(line)
                    if isinstance(obj, dict):
                        parts = [
                            str(obj.get(k, ""))
                            for k in ("prompt", "instruction", "input", "output", "response", "text", "code")
                            if obj.get(k)
                        ]
                        txt = "\n".join(parts).strip()
                    else:
                        txt = str(obj).strip()
                except Exception:
                    txt = line
                if txt:
                    texts.append(txt)
        else:
            raw = fp.read_text(encoding="utf-8", errors="ignore").strip()
            if raw:
                for chunk in raw.split("\n\n"):
                    chunk = chunk.strip()
                    if chunk:
                        texts.append(chunk)
    return texts


def encode_text(text: str, vocab_size: int, bos: int = 2, eos: int = 3) -> list[int]:
    raw = list(text.encode("utf-8"))
    if vocab_size >= 260:
        ids = [b + 4 for b in raw]
    else:
        ids = [b % vocab_size for b in raw]
    return [bos] + ids + [eos]


def make_batch(samples: list[list[int]], seq_len: int, pad: int = 0):
    x_list, y_list = [], []
    for ids in samples:
        chunk = ids[: seq_len + 1]
        if len(chunk) < 2:
            continue
        inp = chunk[:-1]
        tgt = chunk[1:]
        if len(inp) < seq_len:
            pad_len = seq_len - len(inp)
            inp = inp + [pad] * pad_len
            tgt = tgt + [pad] * pad_len
        x_list.append(inp)
        y_list.append(tgt)
    return torch.tensor(x_list, dtype=torch.long), torch.tensor(y_list, dtype=torch.long)


def main():
    ap = argparse.ArgumentParser(description="Extended L3 V5 Trainer (non-destructive)")
    ap.add_argument("--data", type=str, required=False, default="", help="Path to .jsonl or .txt file or folder")
    ap.add_argument("--out", type=str, default="native_ai/checkpoints/l3_checkpoint_v5.pt")
    ap.add_argument("--steps", type=int, default=200)
    ap.add_argument("--batch-size", type=int, default=4)
    ap.add_argument("--seq-len", type=int, default=160)
    ap.add_argument("--d-model", type=int, default=192)
    ap.add_argument("--n-layers", type=int, default=4)
    ap.add_argument("--n-heads", type=int, default=4)
    ap.add_argument("--ff-dim", type=int, default=384)
    ap.add_argument("--lr", type=float, default=3e-4)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--threads", type=int, default=2)
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    torch.manual_seed(args.seed)
    torch.set_num_threads(max(1, args.threads))

    if args.data:
        texts = load_texts(Path(args.data))
    else:
        texts = [
            "السؤال: ما هو نظام لازينوفا؟\nالجواب: منصة ذكاء اصطناعي وتطوير تطبيقات وخدمات محلية.",
            "Question: What is LAZAYNOVA?\nAnswer: A modular AI and software development workspace.",
            "def greet(name: str) -> str:\n    return f'Hello, {name}'\n",
            "const sum = (a, b) => a + b;\nexport default sum;\n",
        ]

    if not texts:
        raise ValueError("No valid training texts found.")

    vocab_size = 260
    context_length = max(320, args.seq_len)
    encoded = [encode_text(t, vocab_size) for t in texts]

    config = {
        "model_name": "LAZAYNOVA L3",
        "version": "native-v5-extended",
        "architecture": "decoder_only_transformer",
        "vocab_size": vocab_size,
        "d_model": args.d_model,
        "n_heads": args.n_heads,
        "n_layers": args.n_layers,
        "ff_dim": args.ff_dim,
        "context_length": context_length,
        "dropout": 0.1,
        "precision": "float32",
        "device": "cpu",
        "initialization": "random",
        "tokenizer": "native_utf8_byte",
        "external_weights": False,
        "external_ai_apis": False,
        "training_version": 5,
    }

    model = LazaynovaL3(config).cpu()
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=0.01)

    print(f"[INFO] Samples={len(encoded)} | Params={model.parameter_count():,} | DryRun={args.dry_run}")
    if args.dry_run:
        xb, yb = make_batch(encoded[: max(1, min(args.batch_size, len(encoded)))], args.seq_len)
        with torch.no_grad():
            _, loss = model(xb, yb)
        print(f"[DRY-RUN OK] batch={tuple(xb.shape)} loss={float(loss):.4f}")
        return

    t0 = time.perf_counter()
    best_loss = float("inf")
    model.train()
    for step in range(1, args.steps + 1):
        idx = [(step * args.batch_size + i) % len(encoded) for i in range(args.batch_size)]
        xb, yb = make_batch([encoded[i] for i in idx], args.seq_len)
        optimizer.zero_grad()
        _, loss = model(xb, yb)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()
        val = float(loss.item())
        if val < best_loss:
            best_loss = val
        if step % max(1, args.steps // 5) == 0 or step == 1:
            print(f"step={step}/{args.steps} loss={val:.4f} best={best_loss:.4f}")

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "format": "LAZAYNOVA_L3_CHECKPOINT_V5",
        "model_name": "LAZAYNOVA L3",
        "config": config,
        "tokenizer": {
            "type": "native_utf8_byte",
            "vocab_size": vocab_size,
            "pad_token": 0,
            "unk_token": 1,
            "bos_token": 2,
            "eos_token": 3,
        },
        "model_state_dict": model.state_dict(),
        "training": {
            "steps_completed": args.steps,
            "best_loss": best_loss,
            "samples": len(encoded),
            "elapsed_seconds": round(time.perf_counter() - t0, 2),
        },
    }
    tmp_path = out_path.with_suffix(".pt.tmp")
    torch.save(payload, tmp_path)
    tmp_path.replace(out_path)

    h = hashlib.sha256()
    with out_path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    print(f"[SAVED] {out_path} ({out_path.stat().st_size:,} bytes) SHA256={h.hexdigest()}")


if __name__ == "__main__":
    main()
