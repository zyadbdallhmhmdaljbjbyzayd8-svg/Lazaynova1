# LAZAYNOVA — Model Ownership, Training & Data Governance

## 1. Clear Separation: Owned Models vs. External Bridges
- **Owned Models (`native_ai/`):** Tokenizer, model architecture, trainer, dataset pipeline, checkpoints, inference code, evaluation suite, and model registry under project control. Owning the training code does **not** by itself mean a model is fully trained or proprietary until data rights, training runs, and evaluated weights are documented.
- **External / Open-Source Bridges (`services/ai-gateway/` / `services/inference/`):** Temporary external APIs or open-source models kept in a separate, swappable layer. They must never be required just to start `backend`, and their weights/licenses must never be mixed with owned model weights.

## 2. Dataset & Training Controls
- **Licensing & Provenance:** Record the source, license, and permitted usage for every dataset; block unlicensed or untrusted sources.
- **Data Hygiene & Splits:** Deduplicate, clean, and split data into train, validation, and test sets with fixed seeds and recorded hyperparameters.
- **Evaluation & Rollback:** Evaluate Arabic, English, and coding quality using task metrics and output checks (not loss alone). Verify checkpoints before promotion and retain rollback versions.

## 3. Storage & Runtime Rules
- **No Large Weights in Git:** Store large model weights and artifacts in dedicated external/object storage with version tags and checksums (`sha256`).
- **Graceful Engine Availability:** Starting `backend` must not depend on running a large training job; if no inference engine is available, report a clear unavailable status rather than hanging or faking success.
