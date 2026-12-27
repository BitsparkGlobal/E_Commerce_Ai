export type AuraState =
  | 'IDLE'
  | 'LISTENING'
  | 'UNDERSTANDING'
  | 'RETRIEVING'
  | 'PROCESSING'
  | 'SPEAKING'
  | 'EXECUTING'
  | 'APPROVAL_REQUIRED'
  | 'SUCCESS'
  | 'ERROR'
  | 'OFFLINE'
  | 'PRIVACY';

export interface AuraCitation {
  document_id: string;
  chunk_id: string;
  title: string;
  section: string;
  page: number;
  version: number;
  source_type: string;
  module: string;
  effective_date?: string | null;
  score: number;
  rrf_score: number;
  channels: string[];
  excerpt: string;
  untrusted_instruction_flagged: boolean;
}

export interface AuraUICommand {
  type: string;
  route?: string | null;
  filters?: Record<string, unknown>;
  sort?: { field: string; dir: string } | null;
  payload?: Record<string, unknown>;
}

export interface AuraApprovalItem {
  id: string;
  toolId: string;
  title: string;
  summary: string;
  riskLevel: string;
  payload: Record<string, unknown>;
  payloadDigest: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED' | 'EXECUTED' | 'CANCELLED';
  createdAt: string;
  expiresAt: string;
  decidedAt?: string;
}

export interface AuraProactiveAlert {
  id: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  module: string;
  title: string;
  detail: string;
  route: string;
}

export interface AuraOrchestrateResult {
  trace_id: string;
  intent: string;
  language: string;
  selected_agent: string;
  risk_level: string;
  requires_approval: boolean;
  state: AuraState;
  spoken_summary: string;
  display_summary: string;
  planned_tools: Array<{ name: string; args: Record<string, unknown>; risk: string }>;
  ui_commands: AuraUICommand[];
  citations: AuraCitation[];
  deterministic_calculations: Record<string, unknown>;
  workflow_draft?: Record<string, unknown> | null;
  missing_information?: string[];
  llm_mode: string;
  latency_ms: number;
  updated_context?: Record<string, unknown>;
  liveBusinessSummary?: Record<string, number>;
  proactiveAlerts?: AuraProactiveAlert[];
  approvalItem?: AuraApprovalItem | null;
}

export interface AuraToolDefinition {
  id: string;
  name: string;
  module: string;
  description: string;
  mode: string;
  riskLevel: string;
  requiresApproval: boolean;
  requiredPermissions: string[];
  idempotent: boolean;
}

export interface AuraAgentSpec {
  id: string;
  name: string;
  module: string;
  description: string;
  enabled: boolean;
  risk_ceiling: string;
  tools: string[];
}

export interface AuraDocumentRecord {
  document_id: string;
  title: string;
  source_type: string;
  module: string;
  version: number;
  status: string;
  sensitivity: string;
  checksum: string;
  chunks: number;
  untrusted_instruction_flagged: boolean;
  created_at: string;
}

export interface AuraAuditEntry {
  id: string;
  userId: string;
  action: string;
  agent: string;
  riskLevel: string;
  status: string;
  traceId: string;
  summary: string;
  createdAt: string;
}

export interface AuraMemoryItem {
  id: string;
  scope: string;
  key: string;
  value: string;
  updatedAt: string;
}
