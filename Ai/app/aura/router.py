from __future__ import annotations

from typing import Any

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from pydantic import BaseModel

from app.aura.agents.registry import agent_registry
from app.aura.core.types import (
    AuraOrchestrateRequest,
    AuraOrchestrateResponse,
    DocumentIngestRequest,
    HybridSearchRequest,
    HybridSearchResponse,
)
from app.aura.inference.llm_engine import llm_engine
from app.aura.ingestion.binary_parser import doc_parser_capabilities, extract_text_from_file_bytes
from app.aura.models.resource_manager import resource_manager
from app.aura.orchestration.graph import orchestrate_aura
from app.aura.retrieval.hybrid_rag import rag_store
from app.aura.voice.voice_pipeline import normalize_for_speech, voice_capabilities

router = APIRouter(prefix="/aura", tags=["AURA Intelligence OS (M24)"])


class SpeechNormalizeRequest(BaseModel):
    text: str


class AgentToggleRequest(BaseModel):
    enabled: bool


@router.get("/health")
async def aura_health() -> dict[str, Any]:
    llm_st = llm_engine.status()
    res = resource_manager.snapshot(
        llm_runtime_available=llm_st["available"],
        llm_provider=llm_st["provider"],
        active_model=llm_st["active_model"],
    )
    return {
        "service": "AURA Intelligence Operating System",
        "status": "operational",
        "llm": llm_st,
        "rag": rag_store.stats(),
        "parsers": doc_parser_capabilities(),
        "voice": voice_capabilities(),
        "resources": res.model_dump(),
        "agents_count": len(agent_registry.list_all()),
    }


@router.get("/resources")
async def aura_resources() -> dict[str, Any]:
    llm_st = llm_engine.status()
    return resource_manager.snapshot(
        llm_runtime_available=llm_st["available"],
        llm_provider=llm_st["provider"],
        active_model=llm_st["active_model"],
    ).model_dump()


@router.get("/models")
async def aura_models() -> dict[str, Any]:
    return llm_engine.status()


@router.get("/agents")
async def list_agents() -> dict[str, Any]:
    return {"items": [a.model_dump() for a in agent_registry.list_all()]}


@router.patch("/agents/{agent_id}")
async def toggle_agent(agent_id: str, body: AgentToggleRequest) -> dict[str, Any]:
    updated = agent_registry.set_enabled(agent_id, body.enabled)
    if not updated:
        raise HTTPException(status_code=404, detail=f"Agent '{agent_id}' not found")
    return updated.model_dump()


@router.post("/knowledge/ingest")
async def ingest_document(req: DocumentIngestRequest) -> dict[str, Any]:
    try:
        return rag_store.ingest(req)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/knowledge/upload")
async def upload_document(
    file: UploadFile = File(...),
    organization_id: str = Form(...),
    title: str = Form(""),
    module: str = Form("M24"),
    source_type: str = Form("policy"),
    collection: str = Form("aura_knowledge_dev"),
) -> dict[str, Any]:
    raw = await file.read()
    if not raw or len(raw) > 25 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File must be non-empty and <= 25 MB.")
    extracted = extract_text_from_file_bytes(file.filename or "upload.txt", raw)
    if not extracted.get("text"):
        raise HTTPException(status_code=400, detail=extracted.get("error", "No extractable text."))
    req = DocumentIngestRequest(
        organization_id=organization_id,
        title=title.strip() or (file.filename or "Uploaded Document"),
        filename=file.filename or "upload.txt",
        content_text=extracted["text"],
        source_type=source_type,
        module=module,
        collection=collection,
    )
    result = rag_store.ingest(req)
    return {**result, "parser": extracted.get("parser"), "pages": extracted.get("pages")}


@router.get("/knowledge/documents")
async def list_documents(organization_id: str, collection: str = "aura_knowledge_dev") -> dict[str, Any]:
    return {
        "collection": collection,
        "items": rag_store.list_documents(organization_id, collection),
    }


@router.post("/knowledge/search", response_model=HybridSearchResponse)
async def search_knowledge(req: HybridSearchRequest) -> HybridSearchResponse:
    return rag_store.search(req)


@router.delete("/knowledge/documents/{document_id}")
async def delete_document(document_id: str, organization_id: str, collection: str = "aura_knowledge_dev") -> dict[str, Any]:
    return rag_store.delete_document(organization_id, document_id, collection)


@router.get("/knowledge/stats")
async def knowledge_stats(collection: str = "aura_knowledge_dev") -> dict[str, Any]:
    return rag_store.stats(collection)


@router.post("/orchestrate", response_model=AuraOrchestrateResponse)
async def orchestrate(req: AuraOrchestrateRequest) -> AuraOrchestrateResponse:
    return await orchestrate_aura(req)


@router.get("/voice/capabilities")
async def get_voice_capabilities() -> dict[str, Any]:
    return voice_capabilities()


@router.post("/voice/normalize")
async def speech_normalize(req: SpeechNormalizeRequest) -> dict[str, str]:
    return {"normalized": normalize_for_speech(req.text)}
