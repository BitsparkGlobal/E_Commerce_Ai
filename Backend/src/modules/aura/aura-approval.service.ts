import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import type { AuraRiskLevel } from './aura-tool-registry.service';

export type AuraApprovalStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'EXECUTED'
  | 'CANCELLED';

export interface AuraApprovalItem {
  id: string;
  organizationId: string;
  requestedByUserId: string;
  toolId: string;
  title: string;
  summary: string;
  riskLevel: AuraRiskLevel;
  payload: Record<string, unknown>;
  payloadDigest: string;
  status: AuraApprovalStatus;
  idempotencyKey: string;
  createdAt: string;
  expiresAt: string;
  decidedByUserId?: string;
  decidedAt?: string;
  decisionNote?: string;
}

export interface AuraAuditEntry {
  id: string;
  organizationId: string;
  userId: string;
  action: string;
  agent: string;
  riskLevel: AuraRiskLevel;
  status: string;
  traceId: string;
  summary: string;
  createdAt: string;
}

export interface AuraMemoryItem {
  id: string;
  organizationId: string;
  userId: string;
  scope: 'USER_PREFERENCE' | 'SESSION_CONTEXT';
  key: string;
  value: string;
  updatedAt: string;
}

function digestPayload(payload: Record<string, unknown>): string {
  return createHash('sha256')
    .update(JSON.stringify(payload, Object.keys(payload).sort()))
    .digest('hex');
}

@Injectable()
export class AuraApprovalService {
  private readonly approvals = new Map<string, AuraApprovalItem>();
  private readonly auditLogs: AuraAuditEntry[] = [];
  private readonly memories = new Map<string, AuraMemoryItem>();
  private readonly executedKeys = new Set<string>();

  createApproval(params: {
    organizationId: string;
    requestedByUserId: string;
    toolId: string;
    title: string;
    summary: string;
    riskLevel: AuraRiskLevel;
    payload: Record<string, unknown>;
    ttlMinutes?: number;
    idempotencyKey?: string;
  }): AuraApprovalItem {
    const id = `apr_${randomUUID().slice(0, 12)}`;
    const now = Date.now();
    const expiresAt = new Date(now + (params.ttlMinutes ?? 30) * 60_000).toISOString();
    const item: AuraApprovalItem = {
      id,
      organizationId: params.organizationId,
      requestedByUserId: params.requestedByUserId,
      toolId: params.toolId,
      title: params.title,
      summary: params.summary,
      riskLevel: params.riskLevel,
      payload: params.payload,
      payloadDigest: digestPayload(params.payload),
      status: 'PENDING',
      idempotencyKey: params.idempotencyKey ?? `idem_${id}`,
      createdAt: new Date(now).toISOString(),
      expiresAt,
    };
    this.approvals.set(id, item);
    return item;
  }

  listApprovals(organizationId: string): AuraApprovalItem[] {
    const now = Date.now();
    return Array.from(this.approvals.values())
      .filter((a) => a.organizationId === organizationId)
      .map((a) => {
        if (a.status === 'PENDING' && new Date(a.expiresAt).getTime() < now) {
          a.status = 'EXPIRED';
        }
        return a;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  decideApproval(
    organizationId: string,
    userId: string,
    approvalId: string,
    decision: 'APPROVE' | 'REJECT' | 'CANCEL',
    expectedDigest?: string,
    note?: string,
  ): AuraApprovalItem {
    const item = this.approvals.get(approvalId);
    if (!item || item.organizationId !== organizationId) {
      throw new NotFoundException(`Approval ${approvalId} not found`);
    }
    if (new Date(item.expiresAt).getTime() < Date.now() && item.status === 'PENDING') {
      item.status = 'EXPIRED';
      throw new BadRequestException('Approval has expired and requires a fresh preview.');
    }
    if (item.status !== 'PENDING') {
      throw new ConflictException(`Approval is already ${item.status}.`);
    }
    if (expectedDigest && expectedDigest !== item.payloadDigest) {
      item.status = 'EXPIRED';
      throw new ConflictException(
        'Underlying action payload changed. Approval invalidated; request a fresh preview.',
      );
    }
    if (decision === 'APPROVE') {
      if (this.executedKeys.has(item.idempotencyKey)) {
        throw new ConflictException('Duplicate approval execution blocked (idempotent).');
      }
      this.executedKeys.add(item.idempotencyKey);
      item.status = 'APPROVED';
    } else if (decision === 'REJECT') {
      item.status = 'REJECTED';
    } else {
      item.status = 'CANCELLED';
    }
    item.decidedByUserId = userId;
    item.decidedAt = new Date().toISOString();
    item.decisionNote = note;
    this.recordAudit({
      organizationId,
      userId,
      action: `approval.${decision.toLowerCase()}`,
      agent: 'governance',
      riskLevel: item.riskLevel,
      status: item.status,
      traceId: item.id,
      summary: `${decision} ${item.title} (${item.toolId})`,
    });
    return item;
  }

  recordAudit(entry: Omit<AuraAuditEntry, 'id' | 'createdAt'>): AuraAuditEntry {
    const rec: AuraAuditEntry = {
      ...entry,
      id: `aud_${randomUUID().slice(0, 12)}`,
      createdAt: new Date().toISOString(),
    };
    this.auditLogs.unshift(rec);
    if (this.auditLogs.length > 500) this.auditLogs.length = 500;
    return rec;
  }

  listAudit(organizationId: string, limit = 100): AuraAuditEntry[] {
    return this.auditLogs
      .filter((l) => l.organizationId === organizationId)
      .slice(0, Math.min(limit, 500));
  }

  listMemory(organizationId: string, userId: string): AuraMemoryItem[] {
    return Array.from(this.memories.values()).filter(
      (m) => m.organizationId === organizationId && m.userId === userId,
    );
  }

  upsertMemory(
    organizationId: string,
    userId: string,
    key: string,
    value: string,
    scope: 'USER_PREFERENCE' | 'SESSION_CONTEXT' = 'USER_PREFERENCE',
  ): AuraMemoryItem {
    const mapKey = `${organizationId}:${userId}:${key}`;
    const item: AuraMemoryItem = {
      id: this.memories.get(mapKey)?.id ?? `mem_${randomUUID().slice(0, 10)}`,
      organizationId,
      userId,
      scope,
      key: key.trim(),
      value: value.trim(),
      updatedAt: new Date().toISOString(),
    };
    this.memories.set(mapKey, item);
    return item;
  }

  deleteMemory(organizationId: string, userId: string, id: string): boolean {
    for (const [k, v] of this.memories.entries()) {
      if (v.id === id && v.organizationId === organizationId && v.userId === userId) {
        this.memories.delete(k);
        return true;
      }
    }
    return false;
  }
}
