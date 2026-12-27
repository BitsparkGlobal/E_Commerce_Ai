from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


class AuraInteractionState(str, Enum):
    IDLE = "IDLE"
    LISTENING = "LISTENING"
    UNDERSTANDING = "UNDERSTANDING"
    RETRIEVING = "RETRIEVING"
    PROCESSING = "PROCESSING"
    SPEAKING = "SPEAKING"
    EXECUTING = "EXECUTING"
    APPROVAL_REQUIRED = "APPROVAL_REQUIRED"
    SUCCESS = "SUCCESS"
    ERROR = "ERROR"
    OFFLINE = "OFFLINE"
    PRIVACY = "PRIVACY"


class AuraRiskLevel(str, Enum):
    LEVEL_0 = "LEVEL_0"  # General knowledge
    LEVEL_1 = "LEVEL_1"  # Authorized read-only business queries
    LEVEL_2 = "LEVEL_2"  # Dashboard navigation, sorting, filtering
    LEVEL_3 = "LEVEL_3"  # Draft creation & safe previews
    LEVEL_4 = "LEVEL_4"  # Record mutations requiring confirmation
    LEVEL_5 = "LEVEL_5"  # Financial/inventory/identity high-impact actions
    LEVEL_6 = "LEVEL_6"  # Critical restricted admin operations


class UICommand(BaseModel):
    type: str
    route: str | None = None
    filters: dict[str, Any] = Field(default_factory=dict)
    sort: dict[str, str] | None = None
    target: str | None = None
    payload: dict[str, Any] = Field(default_factory=dict)
    reversible: bool = True


class KnowledgeChunk(BaseModel):
    chunk_id: str
    document_id: str
    organization_id: str
    store_id: str | None = None
    title: str
    section: str = "General"
    page: int = 1
    source_type: str = "policy"
    module: str = "M24"
    version: int = 1
    status: str = "PUBLISHED"
    required_permissions: list[str] = Field(default_factory=list)
    sensitivity: str = "INTERNAL"
    effective_date: str | None = None
    expiration_date: str | None = None
    content: str
    content_checksum: str
    embedding_model: str
    embedding: list[float] = Field(default_factory=list)
    suspicious_injection_detected: bool = False
    created_at: str = Field(default_factory=lambda: datetime.utcnow().isoformat() + "Z")


class DocumentIngestRequest(BaseModel):
    document_id: str | None = None
    organization_id: str
    store_id: str | None = None
    title: str
    filename: str
    content_text: str
    source_type: str = "policy"
    module: str = "M24"
    version: int = 1
    status: str = "PUBLISHED"
    required_permissions: list[str] = Field(default_factory=list)
    sensitivity: str = "INTERNAL"
    effective_date: str | None = None
    expiration_date: str | None = None
    collection: str = "aura_knowledge_dev"
    chunk_target_chars: int = Field(default=1600, ge=200, le=6000)
    chunk_overlap_chars: int = Field(default=240, ge=0, le=1000)


class HybridSearchRequest(BaseModel):
    query: str
    organization_id: str
    store_id: str | None = None
    user_permissions: list[str] = Field(default_factory=list)
    collection: str = "aura_knowledge_dev"
    top_k: int = Field(default=5, ge=1, le=25)
    rrf_k: int = Field(default=60, ge=1, le=200)
    include_archived: bool = False
    module: str | None = None
    source_type: str | None = None
    min_score: float = Field(default=0.15, ge=0.0, le=1.0)


class AuraCitation(BaseModel):
    document_id: str
    chunk_id: str
    title: str
    section: str
    page: int
    version: int
    source_type: str
    module: str
    effective_date: str | None = None
    score: float
    rrf_score: float
    channels: list[str] = Field(default_factory=list)
    excerpt: str
    untrusted_instruction_flagged: bool = False


class HybridSearchResponse(BaseModel):
    query: str
    collection: str
    backend: str
    embedding_model: str
    evidence_status: str  # SUFFICIENT | INSUFFICIENT_EVIDENCE
    latency_ms: float
    citations: list[AuraCitation]
    conflicts_detected: list[str] = Field(default_factory=list)


class ResourceSnapshot(BaseModel):
    timestamp: str
    os: str
    cpu_cores: int
    ram_total_mb: float
    ram_available_mb: float
    ram_used_percent: float
    disk_free_gb: float
    gpu_name: str | None = None
    vram_total_mb: float | None = None
    vram_free_mb: float | None = None
    vram_used_percent: float | None = None
    llm_runtime_available: bool = False
    llm_provider: str = "none"
    active_model: str | None = None
    queue_depth: int = 0
    active_jobs: int = 0
    priority_policy: list[str] = Field(
        default_factory=lambda: [
            "1. Active voice conversation",
            "2. Interactive user commands",
            "3. Immediate business retrieval",
            "4. Background knowledge ingestion",
            "5. Scheduled analytics and training",
        ]
    )


class AgentSpec(BaseModel):
    id: str
    name: str
    module: str
    description: str
    enabled: bool = True
    risk_ceiling: AuraRiskLevel = AuraRiskLevel.LEVEL_3
    tools: list[str] = Field(default_factory=list)
    keywords: list[str] = Field(default_factory=list)


class AuraOrchestrateRequest(BaseModel):
    prompt: str
    organization_id: str
    user_id: str
    user_permissions: list[str] = Field(default_factory=list)
    current_route: str = "/admin/dashboard"
    collection: str = "aura_knowledge_dev"
    conversation_context: list[dict[str, Any]] = Field(default_factory=list)
    active_filters: dict[str, Any] = Field(default_factory=dict)
    business_context: dict[str, Any] = Field(default_factory=dict)
    privacy_mode: bool = False


class AuraOrchestrateResponse(BaseModel):
    trace_id: str
    intent: str
    language: str
    selected_agent: str
    risk_level: AuraRiskLevel
    requires_approval: bool
    state: AuraInteractionState
    spoken_summary: str
    display_summary: str
    planned_tools: list[dict[str, Any]] = Field(default_factory=list)
    ui_commands: list[UICommand] = Field(default_factory=list)
    citations: list[AuraCitation] = Field(default_factory=list)
    deterministic_calculations: dict[str, Any] = Field(default_factory=dict)
    workflow_draft: dict[str, Any] | None = None
    missing_information: list[str] = Field(default_factory=list)
    llm_mode: str = "deterministic_offline"
    latency_ms: float = 0.0
    updated_context: dict[str, Any] = Field(default_factory=dict)
