import { apiClient } from '@/services/api-client';
import type {
  AuraAgentSpec,
  AuraApprovalItem,
  AuraAuditEntry,
  AuraCitation,
  AuraDocumentRecord,
  AuraMemoryItem,
  AuraOrchestrateResult,
  AuraProactiveAlert,
  AuraToolDefinition,
} from '../types/aura.types';

export interface AuraBriefing {
  currency: string;
  timezone: string;
  timestamp: string;
  source: string;
  metrics: Record<string, number>;
  proactiveAlerts: AuraProactiveAlert[];
}

export interface AuraStatusResponse {
  status: string;
  aiServiceConnected: boolean;
  aiServiceUrl: string;
  redis: string;
  database: string;
  toolsCount: number;
  pendingApprovals: number;
  ai: Record<string, unknown> | null;
  business: AuraBriefing;
}

const unwrap = <T,>(res: { data?: { data?: T } | T }): T =>
  ((res.data as { data?: T })?.data ?? res.data) as T;

export const auraApi = {
  getStatus: async (): Promise<AuraStatusResponse> =>
    unwrap<AuraStatusResponse>(await apiClient.get('/aura/status')),

  getBriefing: async (): Promise<AuraBriefing> =>
    unwrap<AuraBriefing>(await apiClient.get('/aura/briefing')),

  orchestrate: async (payload: {
    prompt: string;
    currentRoute?: string;
    activeFilters?: Record<string, unknown>;
    privacyMode?: boolean;
  }): Promise<AuraOrchestrateResult> =>
    unwrap<AuraOrchestrateResult>(await apiClient.post('/aura/orchestrate', payload)),

  listTools: async (): Promise<{ items: AuraToolDefinition[] }> =>
    unwrap<{ items: AuraToolDefinition[] }>(await apiClient.get('/aura/tools')),

  listAgents: async (): Promise<{ items: AuraAgentSpec[] } | null> =>
    unwrap<{ items: AuraAgentSpec[] } | null>(await apiClient.get('/aura/agents')),

  toggleAgent: async (agentId: string, enabled: boolean) =>
    unwrap(await apiClient.patch(`/aura/agents/${encodeURIComponent(agentId)}`, { enabled })),

  listDocuments: async (): Promise<{ collection: string; items: AuraDocumentRecord[] } | null> =>
    unwrap(await apiClient.get('/aura/knowledge/documents')),

  ingestDocument: async (body: {
    title: string;
    filename: string;
    content_text: string;
    source_type: string;
    module: string;
    version?: number;
    required_permissions?: string[];
  }) => unwrap(await apiClient.post('/aura/knowledge/ingest', body)),

  searchKnowledge: async (query: string, top_k = 5): Promise<{
    evidence_status: string;
    latency_ms: number;
    citations: AuraCitation[];
    backend: string;
    embedding_model: string;
  } | null> => unwrap(await apiClient.post('/aura/knowledge/search', { query, top_k })),

  deleteDocument: async (documentId: string) =>
    unwrap(await apiClient.delete(`/aura/knowledge/documents/${encodeURIComponent(documentId)}`)),

  getResources: async (): Promise<Record<string, unknown> | null> =>
    unwrap(await apiClient.get('/aura/resources')),

  getModels: async (): Promise<Record<string, unknown> | null> =>
    unwrap(await apiClient.get('/aura/models')),

  getVoiceCapabilities: async (): Promise<Record<string, unknown> | null> =>
    unwrap(await apiClient.get('/aura/voice/capabilities')),

  listApprovals: async (): Promise<{ items: AuraApprovalItem[] }> =>
    unwrap(await apiClient.get('/aura/approvals')),

  decideApproval: async (
    id: string,
    decision: 'APPROVE' | 'REJECT' | 'CANCEL',
    expectedDigest?: string,
    note?: string,
  ): Promise<AuraApprovalItem> =>
    unwrap(
      await apiClient.post(`/aura/approvals/${encodeURIComponent(id)}/decide`, {
        decision,
        expectedDigest,
        note,
      }),
    ),

  listActivity: async (): Promise<{ items: AuraAuditEntry[] }> =>
    unwrap(await apiClient.get('/aura/activity')),

  listMemory: async (): Promise<{ items: AuraMemoryItem[] }> =>
    unwrap(await apiClient.get('/aura/memory')),

  saveMemory: async (key: string, value: string): Promise<AuraMemoryItem> =>
    unwrap(await apiClient.post('/aura/memory', { key, value, scope: 'USER_PREFERENCE' })),

  deleteMemory: async (id: string) =>
    unwrap(await apiClient.delete(`/aura/memory/${encodeURIComponent(id)}`)),
};
