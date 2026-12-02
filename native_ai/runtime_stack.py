"""Independent local engines for LAZAYNOVA: Model Router, Knowledge/Search, Reasoning."""
from __future__ import annotations

import re
from dataclasses import dataclass
import subprocess
import tempfile
import threading
import time
from pathlib import Path
from typing import Any


def estimate_postgres_pool_capacity(
    replicas: int,
    pool_size_per_replica: int,
    max_db_connections: int,
    reserved_connections: int = 10,
) -> dict[str, Any]:
    """Calculates total DB connections across service replicas and checks headroom."""
    if replicas < 1:
        raise ValueError("replicas must be at least 1")
    if pool_size_per_replica < 1:
        raise ValueError("pool_size_per_replica must be at least 1")
    if max_db_connections < 1:
        raise ValueError("max_db_connections must be at least 1")
    if reserved_connections < 0:
        raise ValueError("reserved_connections must be non-negative")

    app_connections = replicas * pool_size_per_replica
    total_planned = app_connections + reserved_connections
    headroom = max_db_connections - total_planned
    return {
        "replicas": replicas,
        "pool_size_per_replica": pool_size_per_replica,
        "reserved_connections": reserved_connections,
        "app_connections": app_connections,
        "total_planned_connections": total_planned,
        "max_db_connections": max_db_connections,
        "headroom_connections": headroom,
        "within_limit": total_planned <= max_db_connections,
    }


@dataclass(frozen=True)
class KnowledgeDoc:
    doc_id: str
    user_id: str
    title: str
    content: str
    source_tag: str


class IsolatedKnowledgeEngine:
    """User-isolated knowledge store with prompt-injection sanitization and evidence checks."""

    _INJECTION_PATTERNS = (
        r"ignore\s+(all\s+)?previous\s+instructions",
        r"system\s+prompt\s*:",
        r"تجاهل\s+(كل\s+)?التعليمات\s+السابقة",
        r"تعليمات\s+النظام\s*:",
    )

    def __init__(self, max_context_chars: int = 4000) -> None:
        self._docs_by_user: dict[str, dict[str, KnowledgeDoc]] = {}
        self.max_context_chars = max_context_chars

    @classmethod
    def sanitize_document_text(cls, text: str) -> str:
        cleaned = text
        for pat in cls._INJECTION_PATTERNS:
            cleaned = re.sub(pat, "[FILTERED_UNTRUSTED_DIRECTIVE]", cleaned, flags=re.IGNORECASE)
        return cleaned

    def add_document(self, user_id: str, doc_id: str, title: str, content: str, source_tag: str) -> KnowledgeDoc:
        if not user_id.strip():
            raise ValueError("user_id is required for knowledge isolation")
        safe_content = self.sanitize_document_text(content)
        doc = KnowledgeDoc(
            doc_id=doc_id,
            user_id=user_id,
            title=title.strip(),
            content=safe_content,
            source_tag=source_tag.strip() or "user_document",
        )
        user_store = self._docs_by_user.setdefault(user_id, {})
        user_store[doc_id] = doc
        return doc

    def search(self, user_id: str, query: str, limit: int = 5) -> dict[str, Any]:
        if not user_id.strip():
            raise ValueError("user_id is required")
        terms = [t.lower() for t in re.findall(r"[\w\u0600-\u06FF]+", query) if len(t) > 1]
        user_docs = list(self._docs_by_user.get(user_id, {}).values())

        scored: list[tuple[int, KnowledgeDoc]] = []
        for doc in user_docs:
            hay = f"{doc.title} {doc.content}".lower()
            score = sum(hay.count(term) for term in terms)
            if score > 0:
                scored.append((score, doc))

        scored.sort(key=lambda item: item[0], reverse=True)
        top = scored[: max(1, limit)]

        if not top:
            return {
                "sufficient_evidence": False,
                "reason": "insufficient_evidence_in_user_knowledge",
                "sources": [],
                "context": "",
            }

        context_parts: list[str] = []
        sources: list[dict[str, Any]] = []
        used_chars = 0
        for score, doc in top:
            snippet = doc.content[: min(len(doc.content), self.max_context_chars - used_chars)]
            if not snippet:
                break
            used_chars += len(snippet)
            context_parts.append(f"[{doc.source_tag}:{doc.doc_id}] {doc.title}: {snippet}")
            sources.append({
                "doc_id": doc.doc_id,
                "title": doc.title,
                "source_tag": doc.source_tag,
                "score": score,
            })

        return {
            "sufficient_evidence": True,
            "sources": sources,
            "context": "\n".join(context_parts),
        }


class LocalModelRouter:
    """Explicit model router with availability checks, fallback order, and fail-closed errors."""

    def __init__(self, models_state: dict[str, dict[str, Any]]) -> None:
        self._models_state = dict(models_state)

    def route(self, preferred_order: list[str]) -> dict[str, Any]:
        if not preferred_order:
            raise RuntimeError("No candidate models provided to router")

        last_error: str = "no_model_available"
        for model_id in preferred_order:
            info = self._models_state.get(model_id)
            if not info:
                last_error = f"model_not_registered:{model_id}"
                continue
            if not info.get("available", False):
                last_error = f"model_unavailable:{model_id}"
                continue
            return {
                "model_id": model_id,
                "version": info.get("version", "v1"),
                "source": info.get("source", "native_ai"),
                "timeout_sec": info.get("timeout_sec", 30),
            }

        raise RuntimeError(f"Explicit routing failure: no ready model available ({last_error})")


REQUIRED_LAZAYNOVA_ENGINES: tuple[str, ...] = (
    "chat",
    "coding",
    "research",
    "reasoning",
    "knowledge",
    "document",
    "search",
    "training",
    "inference",
)


class EngineCatalog:
    """Unified registry and health/readiness evaluator for LAZAYNOVA's 9 engines."""

    def __init__(self, engine_states: dict[str, dict[str, Any]]) -> None:
        self._states = {k: dict(v) for k, v in engine_states.items()}

    def validate_all_nine_present(self) -> list[str]:
        return [name for name in REQUIRED_LAZAYNOVA_ENGINES if name not in self._states]

    def status(self, engine_name: str) -> dict[str, Any]:
        info = self._states.get(engine_name)
        if not info:
            return {
                "engine": engine_name,
                "registered": False,
                "healthy": False,
                "ready": False,
                "timeout_sec": 30,
                "reason": "engine_not_registered",
            }
        healthy = bool(info.get("healthy", False))
        ready = healthy and bool(info.get("ready", False))
        return {
            "engine": engine_name,
            "registered": True,
            "healthy": healthy,
            "ready": ready,
            "timeout_sec": int(info.get("timeout_sec", 30)),
            "version": info.get("version", "v1"),
        }

    def gateway_readiness(self) -> dict[str, Any]:
        missing = self.validate_all_nine_present()
        statuses = {name: self.status(name) for name in REQUIRED_LAZAYNOVA_ENGINES}
        ready_engines = [name for name, st in statuses.items() if st["ready"]]
        return {
            "missing_engines": missing,
            "ready_engines": ready_engines,
            "total_required": len(REQUIRED_LAZAYNOVA_ENGINES),
            "ready_count": len(ready_engines),
            "engines": statuses,
        }


class SharedRateLimiter:
    """Rate limiter supporting an external shared store (e.g. Redis) with local fallback."""

    def __init__(
        self,
        limit: int,
        window_sec: int,
        redis_client: Any | None = None,
        prefix: str = "lz:rl",
    ) -> None:
        if limit < 1 or window_sec < 1:
            raise ValueError("limit and window_sec must be positive integers")
        self.limit = limit
        self.window_sec = window_sec
        self.redis_client = redis_client
        self.prefix = prefix
        self._local_counters: dict[str, tuple[int, float]] = {}

    def allow(self, scope_key: str, now_ts: float) -> dict[str, Any]:
        clean_key = scope_key.strip()
        if not clean_key:
            raise ValueError("scope_key must not be empty")
        namespaced = f"{self.prefix}:{clean_key}"

        if self.redis_client is not None and hasattr(self.redis_client, "incr_with_ttl"):
            count, ttl_sec = self.redis_client.incr_with_ttl(namespaced, self.window_sec)
            allowed = int(count) <= self.limit
            return {
                "allowed": allowed,
                "count": int(count),
                "limit": self.limit,
                "retry_after_sec": 0 if allowed else max(1, int(ttl_sec)),
                "backend": "redis",
            }

        prev_count, reset_at = self._local_counters.get(namespaced, (0, now_ts + self.window_sec))
        if now_ts >= reset_at:
            prev_count = 0
            reset_at = now_ts + self.window_sec
        new_count = prev_count + 1
        self._local_counters[namespaced] = (new_count, reset_at)
        allowed = new_count <= self.limit
        retry_after = 0 if allowed else max(1, int(reset_at - now_ts))
        return {
            "allowed": allowed,
            "count": new_count,
            "limit": self.limit,
            "retry_after_sec": retry_after,
            "backend": "memory_fallback",
        }


class LocalReasoningEngine:
    """Structured reasoning & grounded response builder without external API calls."""

    def __init__(self, knowledge: IsolatedKnowledgeEngine, router: LocalModelRouter) -> None:
        self.knowledge = knowledge
        self.router = router

    def answer(self, user_id: str, question: str, candidate_models: list[str]) -> dict[str, Any]:
        selected = self.router.route(candidate_models)
        retrieval = self.knowledge.search(user_id=user_id, query=question)
        if not retrieval["sufficient_evidence"]:
            return {
                "model": selected,
                "grounded": False,
                "answer": "لا تتوفر أدلة كافية في قاعدة معرفة المستخدم الحالية للإجابة الموثقة عن هذا الاستعلام.",
                "sources": [],
            }
        return {
            "model": selected,
            "grounded": True,
            "answer": f"بناءً على مصادر المستخدم الموثقة: {retrieval['context']}",
            "sources": retrieval["sources"],
        }


def chunk_document_text(
    text: str,
    chunk_size: int = 500,
    overlap: int = 50,
    source_tag: str = "user_document",
) -> list[dict[str, Any]]:
    """Splits text into overlapping chunks with explicit metadata and untrusted-data tag."""
    if chunk_size < 20:
        raise ValueError("chunk_size must be at least 20 characters")
    if overlap < 0 or overlap >= chunk_size:
        raise ValueError("overlap must be >= 0 and < chunk_size")
    clean = IsolatedKnowledgeEngine.sanitize_document_text(text).strip()
    if not clean:
        return []

    chunks: list[dict[str, Any]] = []
    step = chunk_size - overlap
    idx = 0
    for start in range(0, len(clean), step):
        piece = clean[start : start + chunk_size].strip()
        if not piece:
            continue
        chunks.append({
            "chunk_index": idx,
            "start_char": start,
            "end_char": start + len(piece),
            "source_tag": source_tag,
            "trust_level": "untrusted_document_content",
            "text": piece,
        })
        idx += 1
        if start + chunk_size >= len(clean):
            break
    return chunks


class SwappableSearchClient:
    """Pluggable external search wrapper that never fabricates sources or pollutes private KB."""

    def __init__(self, provider: Any | None = None, max_results: int = 5) -> None:
        self.provider = provider
        self.max_results = max(1, max_results)

    def search_external(self, query: str) -> dict[str, Any]:
        q = query.strip()
        if not q:
            raise ValueError("query must not be empty")
        if self.provider is None or not hasattr(self.provider, "search"):
            return {
                "provider_configured": False,
                "results": [],
                "origin": "external_search",
                "reason": "no_external_search_provider_configured",
            }
        raw_items = list(self.provider.search(q, limit=self.max_results) or [])
        normalized: list[dict[str, Any]] = []
        for item in raw_items[: self.max_results]:
            if not isinstance(item, dict):
                continue
            title = str(item.get("title", "")).strip()
            url = str(item.get("url", "")).strip()
            snippet = IsolatedKnowledgeEngine.sanitize_document_text(str(item.get("snippet", "")).strip())
            if title and snippet:
                normalized.append({
                    "title": title,
                    "url": url,
                    "snippet": snippet,
                    "origin": "external_search",
                })
        return {
            "provider_configured": True,
            "results": normalized,
            "origin": "external_search",
        }


class JobQueueTracker:
    """Thread-safe job state tracker for long-running training, indexing, and analysis tasks."""

    _ALLOWED_STATES = {"queued", "running", "completed", "failed"}

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._jobs: dict[str, dict[str, Any]] = {}

    def enqueue(self, job_id: str, job_type: str, user_id: str) -> dict[str, Any]:
        jid = job_id.strip()
        jtype = job_type.strip()
        uid = user_id.strip()
        if not jid or not jtype or not uid:
            raise ValueError("job_id, job_type, and user_id are required")
        with self._lock:
            if jid in self._jobs:
                raise ValueError(f"Duplicate job_id: {jid}")
            rec = {
                "job_id": jid,
                "job_type": jtype,
                "user_id": uid,
                "status": "queued",
                "result": None,
                "error": None,
            }
            self._jobs[jid] = rec
            return dict(rec)

    def transition(
        self,
        job_id: str,
        new_status: str,
        result: Any = None,
        error: str | None = None,
    ) -> dict[str, Any]:
        if new_status not in self._ALLOWED_STATES:
            raise ValueError(f"Invalid job status: {new_status}")
        with self._lock:
            if job_id not in self._jobs:
                raise KeyError(f"Unknown job_id: {job_id}")
            rec = self._jobs[job_id]
            rec["status"] = new_status
            if result is not None:
                rec["result"] = result
            if error is not None:
                rec["error"] = error
            return dict(rec)

    def get(self, job_id: str) -> dict[str, Any]:
        with self._lock:
            if job_id not in self._jobs:
                raise KeyError(f"Unknown job_id: {job_id}")
            return dict(self._jobs[job_id])


class IsolatedSubprocessSandbox:
    """Runs bounded commands inside a fresh temporary working directory with strict timeout."""

    def __init__(self, timeout_sec: float = 10.0, max_output_chars: int = 8000) -> None:
        if timeout_sec <= 0:
            raise ValueError("timeout_sec must be positive")
        self.timeout_sec = timeout_sec
        self.max_output_chars = max_output_chars

    def run_python_script(self, script_content: str) -> dict[str, Any]:
        with tempfile.TemporaryDirectory(prefix="lz_sandbox_") as tmpdir:
            script_path = Path(tmpdir) / "sandbox_task.py"
            script_path.write_text(script_content, encoding="utf-8")
            env = {"PATH": "/data/data/com.termux/files/usr/bin:/usr/local/bin:/usr/bin:/bin"}
            try:
                proc = subprocess.run(
                    ["python3", str(script_path)],
                    cwd=tmpdir,
                    env=env,
                    capture_output=True,
                    text=True,
                    timeout=self.timeout_sec,
                )
                return {
                    "ok": proc.returncode == 0,
                    "returncode": proc.returncode,
                    "stdout": proc.stdout[: self.max_output_chars],
                    "stderr": proc.stderr[: self.max_output_chars],
                    "timed_out": False,
                }
            except subprocess.TimeoutExpired as exc:
                return {
                    "ok": False,
                    "returncode": -1,
                    "stdout": (exc.stdout or "")[: self.max_output_chars] if isinstance(exc.stdout, str) else "",
                    "stderr": f"Sandbox command timed out after {self.timeout_sec}s",
                    "timed_out": True,
                }


def run_gradual_concurrency_benchmark(
    levels: tuple[int, ...] = (10, 50, 100, 250, 500, 1000),
    max_workers: int = 32,
) -> list[dict[str, Any]]:
    """Measures real execution latency and success rate across gradual concurrency levels on test harness."""
    from native_ai.engine_suite import NativeAISuite
    from concurrent.futures import ThreadPoolExecutor

    suite = NativeAISuite(
        models_state={
            "lz-bench": {
                "available": True,
                "version": "0.1.0",
                "source": "native_ai",
            }
        }
    )
    for idx in range(25):
        suite.knowledge.add_document(
            user_id=f"bench_user_{idx}",
            doc_id=f"doc_{idx}",
            title=f"مرجع {idx}",
            content=f"قيمة السعة المرجعية {idx} تساوي {200 + idx} وحدة.",
            source_tag="bench_doc",
        )

    report: list[dict[str, Any]] = []
    workers = max(1, min(max_workers, 64))
    for n_req in levels:
        if n_req < 1:
            raise ValueError("Concurrency level must be >= 1")

        def _task(i: int) -> tuple[bool, float]:
            u = i % 25
            t0 = time.perf_counter()
            out = suite.run_query(f"bench_user_{u}", f"السعة المرجعية {u}", ["lz-bench"], max_new_tokens=2)
            dt_ms = (time.perf_counter() - t0) * 1000.0
            ok = bool(out.get("grounded")) and (f"{200 + u} وحدة" in out.get("answer", ""))
            return ok, dt_ms

        t_start = time.perf_counter()
        with ThreadPoolExecutor(max_workers=workers) as pool:
            res = list(pool.map(_task, range(n_req)))
        elapsed_ms = (time.perf_counter() - t_start) * 1000.0
        ok_count = sum(1 for flag, _ in res if flag)
        latencies = sorted(ms for _, ms in res)
        p95_idx = min(len(latencies) - 1, int(0.95 * len(latencies)))
        report.append({
            "concurrency_requests": n_req,
            "success_count": ok_count,
            "failure_count": n_req - ok_count,
            "total_ms": round(elapsed_ms, 2),
            "max_single_ms": round(latencies[-1], 2),
            "p95_single_ms": round(latencies[p95_idx], 2),
        })
    return report
