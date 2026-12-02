import sys
from pathlib import Path as _Path
_ROOT = str(_Path(__file__).resolve().parent.parent)
if _ROOT not in sys.path:
    sys.path.insert(0, _ROOT)

import time
from pathlib import Path
import torch
from modules.native_models.l3.model import LazaynovaL3

CKPT_PATH = Path("native_ai/checkpoints/l3_checkpoint_v4.pt")

def encode_bytes(text: str, tok_cfg: dict) -> list[int]:
    bos = tok_cfg.get("bos_token", 2)
    raw = list(text.encode("utf-8"))
    # إذا كانت الإزاحة 4 لتجنب التضارب مع رموز التحكم 0..3، نتحقق من vocab_size
    vocab_size = tok_cfg.get("vocab_size", 260)
    if max(raw, default=0) + 4 < vocab_size and vocab_size >= 260:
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
    vocab_size = tok_cfg.get("vocab_size", 260)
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
def generate(model, input_ids: list[int], tok_cfg: dict, max_new_tokens: int = 40, temperature: float = 0.8):
    model.eval()
    cfg = model.config if hasattr(model, "config") else {}
    ctx_len = cfg.get("context_length", 320) if isinstance(cfg, dict) else getattr(cfg, "context_length", 320)
    eos_id = tok_cfg.get("eos_token", 3)

    seq = list(input_ids[-ctx_len:])
    for _ in range(max_new_tokens):
        x = torch.tensor([seq[-ctx_len:]], dtype=torch.long)
        out = model(x)
        logits = out[0] if isinstance(out, tuple) else out
        next_logits = logits[0, -1] / max(temperature, 1e-5)
        probs = torch.softmax(next_logits, dim=-1)
        next_id = int(torch.multinomial(probs, num_samples=1).item())
        seq.append(next_id)
        if next_id == eos_id:
            break
    return seq

def main():
    ckpt = torch.load(CKPT_PATH, map_location="cpu", weights_only=False)
    cfg = ckpt["config"]
    tok_cfg = ckpt.get("tokenizer", {})

    model = LazaynovaL3(cfg).cpu()
    model.load_state_dict(ckpt["model_state_dict"], strict=True)

    prompts = [
        ("AR", "مرحبا بك في نظام لازينوفا"),
        ("EN", "Hello LAZAYNOVA system, summarize"),
        ("CODE", "def add(a, b):\n    return "),
    ]

    for tag, prompt in prompts:
        t0 = time.perf_counter()
        prompt_ids = encode_bytes(prompt, tok_cfg)
        full_ids = generate(model, prompt_ids, tok_cfg, max_new_tokens=40, temperature=0.7)
        dt = time.perf_counter() - t0
        gen_text = decode_bytes(full_ids[len(prompt_ids):], tok_cfg)
        print(f"[{tag}] ({dt:.2f}s) Prompt: {prompt!r}")
        print(f"      Output: {gen_text!r}\n")

if __name__ == "__main__":
    main()
