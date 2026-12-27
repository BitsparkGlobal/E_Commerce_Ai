from __future__ import annotations

import hashlib
import math
import os
import re
from typing import Iterable

os.environ.setdefault("FASTEMBED_CACHE_PATH", r"D:\AURA_MODELS\hf_cache")
os.environ.setdefault("HF_HOME", r"D:\AURA_MODELS\hf_cache")

EMBEDDING_MODEL_ID = "aura-hybrid-ngram-256-v1"
EMBEDDING_DIM = 256
NEURAL_MODEL_ID = os.getenv("AURA_EMBEDDING_MODEL", "intfloat/multilingual-e5-small")

_WORD_RE = re.compile(r"[\w\-]+", re.UNICODE)
_neural_model = None
_neural_init_attempted = False


def get_neural_embedder():
    """Lazy-load CPU ONNX neural embedder (fastembed) if installed and cached/reachable."""
    global _neural_model, _neural_init_attempted
    if _neural_init_attempted:
        return _neural_model
    _neural_init_attempted = True
    if os.getenv("AURA_DISABLE_NEURAL_EMBEDDINGS") == "1":
        return None
    try:
        from fastembed import TextEmbedding

        _neural_model = TextEmbedding(
            model_name=NEURAL_MODEL_ID,
            cache_dir=os.getenv("FASTEMBED_CACHE_PATH", r"D:\AURA_MODELS\hf_cache"),
        )
        return _neural_model
    except Exception:
        _neural_model = None
        return None


def active_embedding_info() -> dict[str, object]:
    m = get_neural_embedder()
    if m is not None:
        return {
            "provider": "fastembed_onnx_cpu",
            "model_id": NEURAL_MODEL_ID,
            "is_neural": True,
        }
    return {
        "provider": "hashed_ngram_fallback",
        "model_id": EMBEDDING_MODEL_ID,
        "is_neural": False,
    }


def _hash_bucket(token: str, dim: int = EMBEDDING_DIM) -> tuple[int, float]:
    digest = hashlib.blake2b(token.encode("utf-8"), digest_size=8).digest()
    val = int.from_bytes(digest, "little")
    idx = val % dim
    sign = 1.0 if ((val >> 32) & 1) == 0 else -1.0
    return idx, sign


def embed_text(text: str, dim: int = EMBEDDING_DIM) -> list[float]:
    """
    Lightweight, deterministic, zero-VRAM multilingual embedding combining
    word tokens, exact SKU-style tokens, bigrams, and char 3-grams.
    Handles English, Urdu script, and Roman Urdu cleanly without mixing
    embedding spaces.
    """
    vec = [0.0] * dim
    norm_text = (text or "").lower().strip()
    if not norm_text:
        return vec

    words = _WORD_RE.findall(norm_text)
    for w in words:
        idx, sign = _hash_bucket(f"w:{w}", dim)
        weight = 2.0 if re.search(r"[a-z]{2,}-\w+|\d", w) else 1.2
        vec[idx] += sign * weight
        if len(w) >= 3:
            padded = f"<{w}>"
            for i in range(len(padded) - 2):
                g_idx, g_sign = _hash_bucket(f"c:{padded[i:i+3]}", dim)
                vec[g_idx] += g_sign * 0.45

    for i in range(len(words) - 1):
        b_idx, b_sign = _hash_bucket(f"b:{words[i]}_{words[i+1]}", dim)
        vec[b_idx] += b_sign * 0.8

    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0:
        vec = [round(v / norm, 6) for v in vec]
    return vec


def embed_batch(texts: Iterable[str], dim: int = EMBEDDING_DIM) -> list[list[float]]:
    return [embed_text(t, dim) for t in texts]


def cosine_similarity(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    return float(sum(x * y for x, y in zip(a, b)))
