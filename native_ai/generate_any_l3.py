import argparse
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import torch
from modules.native_models.l3.model import LazaynovaL3


def encode_bytes(text: str, tok_cfg: dict) -> list[int]:
    bos = tok_cfg.get("bos_token", 2)
    vocab_size = int(tok_cfg.get("vocab_size", 260))
    raw = list(text.encode("utf-8"))
    if vocab_size >= 260 and max(raw, default=0) + 4 < vocab_size:
        ids = [b + 4 for b in raw]
    else:
        ids = [b % vocab_size for b in raw]
    return [bos] + ids


def decode_bytes(ids: list[int], tok_cfg: dict) -> str:
    specials = {
        tok_cfg.get("pad_token", 0),
        tok_cfg.get("unk_token", 1),
        tok_cfg.get("bos_token", 2),
        tok_cfg.get("eos_token", 3),
    }
    vocab_size = int(tok_cfg.get("vocab_size", 260))
    out = bytearray()
    for tid in ids:
        if tid == tok_cfg.get("eos_token", 3):
            break
        if tid in specials:
            continue
        b = tid - 4 if (vocab_size >= 260 and tid >= 4) else tid
        if 0 <= b <= 255:
            out.append(b)
    return out.decode("utf-8", errors="replace")


@torch.no_grad()
def generate(model, input_ids: list[int], tok_cfg: dict, max_new_tokens: int = 50, temperature: float = 0.7):
    model.eval()
    ctx_len = int(model.config.get("context_length", 320))
    eos_id = tok_cfg.get("eos_token", 3)
    seq = list(input_ids[-ctx_len:])
    for _ in range(max_new_tokens):
        x = torch.tensor([seq[-ctx_len:]], dtype=torch.long)
        logits, _ = model(x)
        next_logits = logits[0, -1] / max(temperature, 1e-5)
        probs = torch.softmax(next_logits, dim=-1)
        next_id = int(torch.multinomial(probs, num_samples=1).item())
        seq.append(next_id)
        if next_id == eos_id:
            break
    return seq


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ckpt", type=str, default="native_ai/checkpoints/l3_checkpoint_v4.pt")
    ap.add_argument("--prompt", type=str, default="")
    ap.add_argument("--max-tokens", type=int, default=50)
    ap.add_argument("--temp", type=float, default=0.7)
    args = ap.parse_args()

    ckpt = torch.load(args.ckpt, map_location="cpu", weights_only=False)
    model = LazaynovaL3(ckpt["config"]).cpu()
    model.load_state_dict(ckpt["model_state_dict"], strict=True)
    tok_cfg = ckpt.get("tokenizer", {})

    prompts = [args.prompt] if args.prompt else [
        "مرحبا بك في نظام لازينوفا",
        "Explain how a REST API works in short:",
        "def factorial(n):\n    ",
    ]
    for p in prompts:
        t0 = time.perf_counter()
        pids = encode_bytes(p, tok_cfg)
        out_ids = generate(model, pids, tok_cfg, max_new_tokens=args.max_tokens, temperature=args.temp)
        dt = time.perf_counter() - t0
        txt = decode_bytes(out_ids[len(pids):], tok_cfg)
        print(f"({dt:.2f}s) Prompt: {p!r}\n      Gen: {txt!r}\n")


if __name__ == "__main__":
    main()
