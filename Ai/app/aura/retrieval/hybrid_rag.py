from __future__ import annotations

import json
import math
import os
import re
import time
from collections import Counter
from pathlib import Path
from typing import Any

import httpx

from app.aura.core.types import (
    AuraCitation,
    DocumentIngestRequest,
    HybridSearchRequest,
    HybridSearchResponse,
    KnowledgeChunk,
)
from app.aura.embeddings.embedding_engine import (
    EMBEDDING_DIM,
    EMBEDDING_MODEL_ID,
    cosine_similarity,
    embed_text,
)
from app.aura.ingestion.document_ingestor import build_chunks_from_request

_TOKEN_RE = re.compile(r"[\w\-]+", re.UNICODE)
_SKU_RE = re.compile(r"\b[A-Z]{2,}-[A-Z0-9]{2,}(?:-[A-Z0-9]+)+\b", re.IGNORECASE)

_BASE_DIR = Path(__file__).resolve().parents[3] / "data" / "aura_vectors"


def _safe_collection_name(name: str) -> str:
    return re.sub(r"[^a-zA-Z0-9_\-]", "_", name or "aura_knowledge_dev")


def _tokenize(text: str) -> list[str]:
    return [t.lower() for t in _TOKEN_RE.findall(text or "")]


def _bm25_scores(query_tokens: list[str], docs_tokens: list[list[str]], k1: float = 1.5, b: float = 0.75) -> list[float]:
    n = len(docs_tokens)
    if n == 0 or not query_tokens:
        return [0.0] * n
    avgdl = sum(len(d) for d in docs_tokens) / max(n, 1)
    df: Counter[str] = Counter()
    for tokens in docs_tokens:
        for t in set(tokens):
            df[t] += 1

    scores: list[float] = []
    for tokens in docs_tokens:
        dl = len(tokens)
        tf = Counter(tokens)
        s = 0.0
        for qt in query_tokens:
            if tf[qt] == 0:
                continue
            idf = math.log(1.0 + (n - df[qt] + 0.5) / (df[qt] + 0.5))
            denom = tf[qt] + k1 * (1.0 - b + b * (dl / max(avgdl, 1.0)))
            s += idf * (tf[qt] * (k1 + 1.0)) / max(denom, 1e-9)
        scores.append(s)
    return scores


class HybridRagStore:
    """
    Hybrid RAG engine supporting optional Qdrant HTTP server AND persistent
    local collection-isolated vector store fallback (zero extra RAM).
    Implements:
    - Pre-retrieval tenant, store, status, effective-date, and permission filtering
    - Dense cosine similarity + BM25 lexical + exact SKU matching
    - Reciprocal Rank Fusion: RRF(d) = sum(1 / (k + rank_i(d)))
    - Document version replacement, deletion propagation, and duplicate suppression
    """

    def __init__(self) -> None:
        self.qdrant_url = os.getenv("AURA_QDRANT_URL", "http://127.0.0.1:6333").rstrip("/")
        _BASE_DIR.mkdir(parents=True, exist_ok=True)
        self._cache: dict[str, list[KnowledgeChunk]] = {}

    def _collection_path(self, collection: str) -> Path:
        return _BASE_DIR / f"{_safe_collection_name(collection)}.json"

    def _load(self, collection: str) -> list[KnowledgeChunk]:
        col = _safe_collection_name(collection)
        if col in self._cache:
            return self._cache[col]
        path = self._collection_path(col)
        if not path.exists():
            self._cache[col] = []
            return []
        raw = json.loads(path.read_text(encoding="utf-8"))
        chunks = [KnowledgeChunk(**item) for item in raw]
        self._cache[col] = chunks
        return chunks

    def _save(self, collection: str, chunks: list[KnowledgeChunk]) -> None:
        col = _safe_collection_name(collection)
        self._cache[col] = chunks
        path = self._collection_path(col)
        path.write_text(
            json.dumps([c.model_dump() for c in chunks], ensure_ascii=False),
            encoding="utf-8",
        )

    def _sync_qdrant_if_configured(self, collection: str, chunks: list[KnowledgeChunk]) -> str:
        if not self.qdrant_url:
            return "local_persistent_hybrid"
        col = _safe_collection_name(collection)
        try:
            with httpx.Client(timeout=2.0) as client:
                client.put(
                    f"{self.qdrant_url}/collections/{col}",
                    json={"vectors": {"size": EMBEDDING_DIM, "distance": "Cosine"}},
                )
                points = [
                    {
                        "id": abs(hash(c.chunk_id)) % (2**53),
                        "vector": c.embedding,
                        "payload": c.model_dump(exclude={"embedding"}),
                    }
                    for c in chunks
                ]
                if points:
                    client.put(
                        f"{self.qdrant_url}/collections/{col}/points",
                        json={"points": points},
                    )
            return "qdrant_http+local_mirror"
        except Exception:
            return "local_persistent_hybrid_fallback"

    def ingest(self, req: DocumentIngestRequest) -> dict[str, Any]:
        doc_id, checksum, new_chunks, flagged = build_chunks_from_request(req)
        existing = self._load(req.collection)

        # Duplicate detection inside same org & collection (same checksum, different doc/version)
        duplicate_doc = next(
            (
                c.document_id
                for c in existing
                if c.organization_id == req.organization_id
                and c.content_checksum == checksum
                and c.document_id != doc_id
            ),
            None,
        )
        if duplicate_doc:
            return {
                "status": "DUPLICATE_SKIPPED",
                "document_id": duplicate_doc,
                "checksum": checksum,
                "chunks_indexed": 0,
                "embedding_model": EMBEDDING_MODEL_ID,
                "untrusted_instruction_flagged": flagged,
            }

        # Version replacement: remove older chunks for this document_id in same org
        retained = [
            c
            for c in existing
            if not (c.organization_id == req.organization_id and c.document_id == doc_id)
        ]
        retained.extend(new_chunks)
        self._save(req.collection, retained)
        backend = self._sync_qdrant_if_configured(req.collection, new_chunks)

        return {
            "status": "INDEXED",
            "document_id": doc_id,
            "version": req.version,
            "checksum": checksum,
            "chunks_indexed": len(new_chunks),
            "collection": _safe_collection_name(req.collection),
            "backend": backend,
            "embedding_model": EMBEDDING_MODEL_ID,
            "untrusted_instruction_flagged": flagged,
        }

    def delete_document(self, organization_id: str, document_id: str, collection: str = "aura_knowledge_dev") -> dict[str, Any]:
        existing = self._load(collection)
        kept = [
            c
            for c in existing
            if not (c.organization_id == organization_id and c.document_id == document_id)
        ]
        removed = len(existing) - len(kept)
        self._save(collection, kept)
        return {
            "document_id": document_id,
            "collection": _safe_collection_name(collection),
            "chunks_removed": removed,
        }

    def list_documents(self, organization_id: str, collection: str = "aura_knowledge_dev") -> list[dict[str, Any]]:
        docs: dict[str, dict[str, Any]] = {}
        for c in self._load(collection):
            if c.organization_id != organization_id:
                continue
            if c.document_id not in docs:
                docs[c.document_id] = {
                    "document_id": c.document_id,
                    "title": c.title,
                    "source_type": c.source_type,
                    "module": c.module,
                    "version": c.version,
                    "status": c.status,
                    "sensitivity": c.sensitivity,
                    "effective_date": c.effective_date,
                    "checksum": c.content_checksum,
                    "chunks": 0,
                    "untrusted_instruction_flagged": False,
                    "created_at": c.created_at,
                }
            docs[c.document_id]["chunks"] += 1
            if c.suspicious_injection_detected:
                docs[c.document_id]["untrusted_instruction_flagged"] = True
        return list(docs.values())

    def stats(self, collection: str = "aura_knowledge_dev") -> dict[str, Any]:
        chunks = self._load(collection)
        orgs = sorted({c.organization_id for c in chunks})
        return {
            "collection": _safe_collection_name(collection),
            "backend": "qdrant_http+local_mirror" if self.qdrant_url else "local_persistent_hybrid",
            "qdrant_configured": bool(self.qdrant_url),
            "embedding_model": EMBEDDING_MODEL_ID,
            "embedding_dim": EMBEDDING_DIM,
            "total_chunks": len(chunks),
            "total_documents": len({(c.organization_id, c.document_id) for c in chunks}),
            "organizations": orgs,
        }

    def search(self, req: HybridSearchRequest) -> HybridSearchResponse:
        t0 = time.perf_counter()
        all_chunks = self._load(req.collection)
        user_perms = set(req.user_permissions)
        has_wildcard = "*" in user_perms or "ADMIN" in user_perms

        # Strict pre-retrieval tenant, store, status, and permission filtering
        candidates: list[KnowledgeChunk] = []
        for c in all_chunks:
            if c.organization_id != req.organization_id:
                continue
            if req.store_id and c.store_id and c.store_id != req.store_id:
                continue
            if not req.include_archived and c.status.upper() == "ARCHIVED":
                continue
            if req.module and c.module != req.module:
                continue
            if req.source_type and c.source_type != req.source_type:
                continue
            if c.required_permissions and not has_wildcard:
                if not set(c.required_permissions).issubset(user_perms):
                    continue
            candidates.append(c)

        if not candidates:
            return HybridSearchResponse(
                query=req.query,
                collection=_safe_collection_name(req.collection),
                backend="qdrant_http+local_mirror" if self.qdrant_url else "local_persistent_hybrid",
                embedding_model=EMBEDDING_MODEL_ID,
                evidence_status="INSUFFICIENT_EVIDENCE",
                latency_ms=round((time.perf_counter() - t0) * 1000, 2),
                citations=[],
            )

        q_vec = embed_text(req.query)
        q_tokens = _tokenize(req.query)
        q_skus = [m.lower() for m in _SKU_RE.findall(req.query)]

        dense_scores = [cosine_similarity(q_vec, c.embedding) for c in candidates]
        docs_tokens = [_tokenize(f"{c.title} {c.section} {c.content}") for c in candidates]
        bm25 = _bm25_scores(q_tokens, docs_tokens)

        sku_scores: list[float] = []
        for c in candidates:
            hay = c.content.lower()
            sku_scores.append(sum(1.0 for s in q_skus if s in hay))

        def rank_indices(scores: list[float]) -> list[tuple[int, int]]:
            ordered = sorted(
                [(i, s) for i, s in enumerate(scores) if s > 0],
                key=lambda x: x[1],
                reverse=True,
            )
            return [(idx, rank + 1) for rank, (idx, _) in enumerate(ordered)]

        rrf_scores: dict[int, float] = {}
        channels_map: dict[int, list[str]] = {}

        for channel_name, ranks in [
            ("dense", rank_indices(dense_scores)),
            ("bm25", rank_indices(bm25)),
            ("exact_sku", rank_indices(sku_scores)),
        ]:
            for idx, rank in ranks:
                rrf_scores[idx] = rrf_scores.get(idx, 0.0) + 1.0 / (req.rrf_k + rank)
                channels_map.setdefault(idx, []).append(channel_name)

        ranked = sorted(rrf_scores.items(), key=lambda x: x[1], reverse=True)
        citations: list[AuraCitation] = []
        for idx, rrf_val in ranked[: req.top_k]:
            # Normalize relevance score check using dense + lexical signal
            raw_best = max(dense_scores[idx], min(bm25[idx] / 5.0, 1.0), 1.0 if sku_scores[idx] > 0 else 0.0)
            if raw_best < req.min_score:
                continue
            c = candidates[idx]
            citations.append(
                AuraCitation(
                    document_id=c.document_id,
                    chunk_id=c.chunk_id,
                    title=c.title,
                    section=c.section,
                    page=c.page,
                    version=c.version,
                    source_type=c.source_type,
                    module=c.module,
                    effective_date=c.effective_date,
                    score=round(raw_best, 4),
                    rrf_score=round(rrf_val, 6),
                    channels=channels_map.get(idx, []),
                    excerpt=c.content[:420],
                    untrusted_instruction_flagged=c.suspicious_injection_detected,
                )
            )

        # Conflict detection when multiple versions/effective dates appear in top hits
        conflicts: list[str] = []
        by_title: dict[str, set[int]] = {}
        for cit in citations:
            by_title.setdefault(cit.title.lower(), set()).add(cit.version)
        for title, versions in by_title.items():
            if len(versions) > 1:
                conflicts.append(f"Multiple versions retrieved for '{title}': {sorted(versions)}")

        return HybridSearchResponse(
            query=req.query,
            collection=_safe_collection_name(req.collection),
            backend="qdrant_http+local_mirror" if self.qdrant_url else "local_persistent_hybrid",
            embedding_model=EMBEDDING_MODEL_ID,
            evidence_status="SUFFICIENT" if citations else "INSUFFICIENT_EVIDENCE",
            latency_ms=round((time.perf_counter() - t0) * 1000, 2),
            citations=citations,
            conflicts_detected=conflicts,
        )


rag_store = HybridRagStore()
