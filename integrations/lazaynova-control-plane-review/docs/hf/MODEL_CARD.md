---
license: gpl-3.0
library_name: lazaynova-native
tags:
  - lazaynova
  - decoder-only-transformer
  - byte-level
  - arabic
  - native
language:
  - ar
  - en
pipeline_tag: text-generation
base_model: null
---

# LAZAYNOVA-L3 (native, trained from scratch)

## What this is
A decoder-only Transformer for the LAZAYNOVA platform. Weights are initialised
from scratch and trained on the LAZAYNOVA corpus. **No external model weights
were used, fine-tuned, renamed or re-published.**

## Architecture
| Field | Value |
|---|---|
| architecture | decoder_only_transformer |
| tokenizer | native UTF-8 byte tokenizer (PAD 0, UNK 1, BOS 2, EOS 3, byte offset 4) |
| vocab_size | 260 |
| precision | float32 (CPU) |
| external_weights | false |
| external_ai_apis | false |

Two profiles exist and must never be conflated:

1. **Native spec** (`config/models/l3.json` + `train_l3_v4.py`): d_model 128,
   n_heads 4, n_layers 2, ff_dim 256, context 128 (V4 experimental context 320).
2. **Control-plane profile** (this card's default artifact when the full run has
   not completed): d_model 48, n_heads 4, n_layers 2, ff_dim 96, context 64 —
   trainable and verifiable on CPU inside a serverless runtime.

## Training status — read this before using the weights
- [ ] Full native training (spec profile) completed: **NOT DONE unless the
      `TRAINING_COMPLETED` marker file is present in this repository.**
- [x] Training, evaluation, checkpoint hashing, loading and generation code
      verified end-to-end on the control-plane profile.
- A dry run is **not** training. A forward pass is **not** a working assistant.

## Checkpoint integrity
`checkpoint.sha256` contains the sha256 of the uploaded weight payload. Verify:

```bash
sha256sum l3_checkpoint_v4.pt
cat checkpoint.sha256
```

## Inference
```python
import torch
payload = torch.load("l3_checkpoint_v4.pt", map_location="cpu", weights_only=False)
cfg = payload["config"]; state = payload["model_state_dict"]
# build modules/native_models/l3/model.py:LZTransformer(cfg), load_state_dict(state)
```

Control-plane (TypeScript, no torch):
```bash
curl -X POST $BASE/api/v1/l3/generate -H 'content-type: application/json' \
  -d '{"prompt":"ما هو LAZAYNOVA؟","maxNewTokens":32}'
```

## Evaluation
Metrics are written by the trainer into the run report (`val loss`, `perplexity`,
`seed`, `dataset sha256`, `steps`). Do not quote a number that is not in the
report.

## License
GPL-3.0-or-later (the source repository is GPL v3; derivatives inherit it).
