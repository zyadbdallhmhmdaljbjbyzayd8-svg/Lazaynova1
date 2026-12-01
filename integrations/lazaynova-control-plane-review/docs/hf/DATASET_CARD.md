---
license: gpl-3.0
size_categories:
  - n<1K
language:
  - ar
  - en
task_categories:
  - text-generation
configs:
  - config_name: default
    data_files:
      - split: train
        path: "*.jsonl"
---

# LAZAYNOVA-Datasets

## Contents
Instruction/response pairs authored for the LAZAYNOVA platform in Arabic and
English, covering: platform architecture, native-first policy, L3/L4/L5 layers,
training, checkpoints, security and deployment.

## Record schema
```json
{"instruction": "string", "response": "string", "language": "ar|en", "domain": "string"}
```

## Licensing and safety
- All records are authored for this project; no third-party licensed text.
- No personal data, no credentials, no scraped content of unknown provenance.
- License: GPL-3.0-or-later (matches the source repository).

## Preflight (run before training)
```bash
python3 - <<'PY'
import json, collections
rows = [json.loads(l) for l in open("sample_ar_v3.jsonl") if l.strip()]
print("records:", len(rows))
print("languages:", collections.Counter(r.get("language") for r in rows))
assert all({"instruction","response"} <= set(r) for r in rows), "schema violation"
PY
```

## Splits
Language-stratified, seed 42, 80/20 train/validation — identical to
`native_ai/training/train_l3_v4.py:split_records`.
