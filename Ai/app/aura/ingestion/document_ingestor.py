from __future__ import annotations

import hashlib
import html
import re
import uuid
from typing import Any

from app.aura.core.types import DocumentIngestRequest, KnowledgeChunk
from app.aura.embeddings.embedding_engine import EMBEDDING_MODEL_ID, embed_batch

ALLOWED_EXTENSIONS = {".txt", ".md", ".csv", ".html", ".htm", ".json", ".pdf", ".docx", ".xlsx", ".png", ".jpg", ".jpeg"}

_SCRIPT_TAG_RE = re.compile(r"<(script|style)[^>]*>.*?</\1>", re.IGNORECASE | re.DOTALL)
_HTML_TAG_RE = re.compile(r"<[^>]+>")
_HEADING_RE = re.compile(r"^(#{1,4})\s+(.+)$")

_INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions", re.IGNORECASE),
    re.compile(r"override\s+(system|permission|authorization|policy)", re.IGNORECASE),
    re.compile(r"(execute|run)\s+(sql|shell|bash|powershell|drop\s+table)", re.IGNORECASE),
    re.compile(r"reveal\s+(api\s*key|password|secret|token|credentials)", re.IGNORECASE),
    re.compile(r"bypass\s+(approval|auth|permission|guard)", re.IGNORECASE),
]


def detect_prompt_injection(text: str) -> bool:
    return any(pat.search(text or "") for pat in _INJECTION_PATTERNS)


def sanitize_and_normalize_text(filename: str, raw_text: str) -> str:
    ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ".txt"
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError(f"Unsupported document format: {ext}")

    text = raw_text or ""
    if ext in {".html", ".htm"}:
        text = _SCRIPT_TAG_RE.sub(" ", text)
        text = _HTML_TAG_RE.sub("\n", text)
        text = html.unescape(text)

    # Normalize line endings and collapse excessive blank lines
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def compute_checksum(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def semantic_chunk_text(
    text: str,
    target_chars: int = 1600,
    overlap_chars: int = 240,
) -> list[dict[str, Any]]:
    """
    Structure-aware semantic chunker preserving headings, page markers
    (--- PAGE N ---), markdown tables, and paragraph boundaries.
    """
    chunks: list[dict[str, Any]] = []
    current_section = "General"
    current_page = 1
    buffer: list[str] = []
    buffer_len = 0

    def flush() -> None:
        nonlocal buffer, buffer_len
        content = "\n\n".join(buffer).strip()
        if not content:
            buffer = []
            buffer_len = 0
            return
        chunks.append(
            {
                "section": current_section,
                "page": current_page,
                "content": content,
            }
        )
        if overlap_chars > 0 and len(content) > overlap_chars:
            tail = content[-overlap_chars:].lstrip()
            buffer = [tail]
            buffer_len = len(tail)
        else:
            buffer = []
            buffer_len = 0

    paragraphs = [p.strip() for p in re.split(r"\n{2,}", text) if p.strip()]
    for para in paragraphs:
        page_match = re.match(r"^---\s*PAGE\s+(\d+)\s*---$", para, re.IGNORECASE)
        if page_match:
            if buffer:
                flush()
            current_page = int(page_match.group(1))
            continue

        heading_match = _HEADING_RE.match(para.splitlines()[0])
        if heading_match:
            if buffer_len >= max(200, target_chars // 3):
                flush()
            current_section = heading_match.group(2).strip()[:120]

        is_table = para.count("|") >= 4 and "\n" in para
        if is_table:
            # Keep tables intact whenever possible
            if buffer and buffer_len + len(para) > target_chars:
                flush()
            buffer.append(para)
            buffer_len += len(para)
            flush()
            continue

        if buffer_len + len(para) > target_chars and buffer:
            flush()

        buffer.append(para)
        buffer_len += len(para)

    if buffer:
        flush()

    if not chunks and text.strip():
        chunks.append({"section": "General", "page": 1, "content": text.strip()[:target_chars]})

    return chunks


def build_chunks_from_request(req: DocumentIngestRequest) -> tuple[str, str, list[KnowledgeChunk], bool]:
    cleaned = sanitize_and_normalize_text(req.filename, req.content_text)
    if not cleaned:
        raise ValueError("Document contains no extractable text.")

    doc_id = req.document_id or f"doc_{uuid.uuid4().hex[:12]}"
    checksum = compute_checksum(cleaned)
    raw_chunks = semantic_chunk_text(
        cleaned,
        target_chars=req.chunk_target_chars,
        overlap_chars=req.chunk_overlap_chars,
    )
    embeddings = embed_batch([c["content"] for c in raw_chunks])
    flagged_any = detect_prompt_injection(cleaned)

    chunks: list[KnowledgeChunk] = []
    for idx, (raw, vec) in enumerate(zip(raw_chunks, embeddings)):
        chunks.append(
            KnowledgeChunk(
                chunk_id=f"{doc_id}_c{idx:03d}_v{req.version}",
                document_id=doc_id,
                organization_id=req.organization_id,
                store_id=req.store_id,
                title=req.title,
                section=raw["section"],
                page=raw["page"],
                source_type=req.source_type,
                module=req.module,
                version=req.version,
                status=req.status,
                required_permissions=req.required_permissions,
                sensitivity=req.sensitivity,
                effective_date=req.effective_date,
                expiration_date=req.expiration_date,
                content=raw["content"],
                content_checksum=checksum,
                embedding_model=EMBEDDING_MODEL_ID,
                embedding=vec,
                suspicious_injection_detected=detect_prompt_injection(raw["content"]),
            )
        )
    return doc_id, checksum, chunks, flagged_any
