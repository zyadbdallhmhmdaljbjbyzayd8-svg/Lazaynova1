from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

VERIFIED_RECORDS: list[dict[str, str]] = [
    {
        "id": "lz-model-l3-001",
        "domain": "model_architecture",
        "source": "lazaynova:native_ai/training/train_l3_v4.py",
        "title": "L3 Native V4 Training & Dry-Run Contract",
        "summary": "L3 Native V4 supports dry-run forward validation and structured dataset preflight prior to cloud GPU training.",
        "prompt": "Summarize the L3 Native V4 preflight and dry-run training contract in LAZAYNOVA.",
        "response": "L3 Native V4 validates dataset structure first, runs a dry-run forward pass to verify loss computation, and keeps checkpoint_verified false until an actual checkpoint passes verification.",
    },
    {
        "id": "lz-code-l4-002",
        "domain": "code_intelligence",
        "source": "lazaynova:native_ai/knowledge_factory/code_intelligence.py",
        "title": "L4 Code Intelligence Static Analysis",
        "summary": "L4 Code inspects source symbols and declarations with graceful handling when optional runtime dependencies are absent.",
        "prompt": "How should L4 Code handle missing optional TypeScript compiler dependencies during local runs?",
        "response": "L4 Code should report environment availability explicitly, execute Python and static checks reliably, and gate compiler-api dependent checks cleanly when node_modules/typescript is missing.",
    },
    {
        "id": "lz-search-l4-003",
        "domain": "knowledge_search",
        "source": "lazaynova:tests/test_knowledge_factory_v02.py",
        "title": "L4 Knowledge & Retrieval Verification",
        "summary": "Knowledge indexing and retrieval tests ensure deterministic lookup and clean failure modes on empty or invalid queries.",
        "prompt": "What are the core verification checks for L4 knowledge retrieval?",
        "response": "Verify document ingestion, deterministic ranking/matching for valid queries, and safe handling of empty or missing knowledge entries.",
    },
    {
        "id": "lz-research-l5-004",
        "domain": "research_evolution",
        "source": "lazaynova:tests/test_evolution_core.py",
        "title": "L5 Research & Evolution Loop",
        "summary": "Evolution core coordinates iterative candidate evaluation with explicit pass/fail evidence instead of unverified claims.",
        "prompt": "How does L5 Research keep evaluation honest across iterations?",
        "response": "Every iteration records concrete execution evidence, separates verified passes from failures or unverified steps, and avoids promoting unvalidated artifacts.",
    },
    {
        "id": "lz-scale-serve-005",
        "domain": "high_concurrency_serving",
        "source": "lazaynova:backend/src/server.ts",
        "title": "High-Concurrency Serving & Edge Protection",
        "summary": "Serving hundreds of thousands of users requires stateless horizontal scaling, rate limiting, strict auth, bounded token budgets, and async queueing.",
        "prompt": "What architectural controls are needed before serving hundreds of thousands of concurrent users?",
        "response": "Enforce authentication and per-client rate limiting, bound request payloads and token limits, decouple heavy inference behind queues/workers, and monitor latency, error rates, and saturation.",
    },
]


def validate_record(record: dict[str, str]) -> None:
    required_keys = ["id", "domain", "source", "title", "summary", "prompt", "response"]
    for key in required_keys:
        val = record.get(key)
        if not isinstance(val, str) or not val.strip():
            raise ValueError(f"Invalid or empty field '{key}' in record {record.get('id')}")


def build_corpus(repo_root: Path, output_rel: str = "data/verified_training_samples.jsonl") -> dict:
    out_path = repo_root / output_rel
    out_path.parent.mkdir(parents=True, exist_ok=True)

    lines: list[str] = []
    seen_ids: set[str] = set()
    for rec in VERIFIED_RECORDS:
        validate_record(rec)
        if rec["id"] in seen_ids:
            raise ValueError(f"Duplicate record id: {rec['id']}")
        seen_ids.add(rec["id"])
        lines.append(json.dumps(rec, ensure_ascii=False))

    payload_text = "\n".join(lines) + "\n"
    out_path.write_text(payload_text, encoding="utf-8")
    digest = hashlib.sha256(payload_text.encode("utf-8")).hexdigest()

    return {
        "output_file": str(out_path),
        "records_count": len(lines),
        "sha256": digest,
        "bytes": out_path.stat().st_size,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Build verified training corpus for LAZAYNOVA.")
    parser.add_argument("--repo-root", default=".", help="Path to repository root")
    parser.add_argument(
        "--output",
        default="data/verified_training_samples.jsonl",
        help="Output JSONL path relative to repo root",
    )
    args = parser.parse_args()

    summary = build_corpus(Path(args.repo_root).resolve(), args.output)
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
