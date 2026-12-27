import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { AuraApprovalService } from './aura-approval.service';

describe('AuraApprovalService (Governance, Binding, Idempotency & Isolation)', () => {
  let svc: AuraApprovalService;

  beforeEach(() => {
    svc = new AuraApprovalService();
  });

  it('enforces payload-digest binding and invalidates approval when underlying payload changes', () => {
    const item = svc.createApproval({
      organizationId: 'org_a',
      requestedByUserId: 'u1',
      toolId: 'execute_refund_approval',
      title: 'Refund ORD-1',
      summary: 'Refund PKR 1,620',
      riskLevel: 'LEVEL_5',
      payload: { orderId: 'ORD-1', amount: 1620 },
    });

    expect(() =>
      svc.decideApproval('org_a', 'admin_1', item.id, 'APPROVE', 'tampered_digest'),
    ).toThrow(ConflictException);
    expect(svc.listApprovals('org_a')[0].status).toBe('EXPIRED');
  });

  it('blocks cross-organization approval decisions and duplicate execution', () => {
    const item = svc.createApproval({
      organizationId: 'org_a',
      requestedByUserId: 'u1',
      toolId: 'prepare_stock_transfer',
      title: 'Transfer 50 units',
      summary: 'Karachi -> Lahore',
      riskLevel: 'LEVEL_5',
      payload: { qty: 50 },
    });

    expect(() =>
      svc.decideApproval('org_b', 'admin_b', item.id, 'APPROVE', item.payloadDigest),
    ).toThrow(NotFoundException);

    const approved = svc.decideApproval('org_a', 'admin_a', item.id, 'APPROVE', item.payloadDigest);
    expect(approved.status).toBe('APPROVED');

    expect(() =>
      svc.decideApproval('org_a', 'admin_a', item.id, 'APPROVE', item.payloadDigest),
    ).toThrow(ConflictException);
  });

  it('rejects expired approvals', () => {
    const item = svc.createApproval({
      organizationId: 'org_a',
      requestedByUserId: 'u1',
      toolId: 'execute_refund_approval',
      title: 'Expired Refund',
      summary: 'Expired',
      riskLevel: 'LEVEL_5',
      payload: { amount: 100 },
      ttlMinutes: -5,
    });
    expect(() =>
      svc.decideApproval('org_a', 'admin_a', item.id, 'APPROVE', item.payloadDigest),
    ).toThrow(BadRequestException);
  });

  it('isolates private memory strictly per organization and user', () => {
    const mem = svc.upsertMemory('org_a', 'user_1', 'reporting_currency', 'Always use PKR');
    expect(svc.listMemory('org_a', 'user_1')).toHaveLength(1);
    expect(svc.listMemory('org_a', 'user_2')).toHaveLength(0);
    expect(svc.listMemory('org_b', 'user_1')).toHaveLength(0);
    expect(svc.deleteMemory('org_a', 'user_2', mem.id)).toBe(false);
    expect(svc.deleteMemory('org_a', 'user_1', mem.id)).toBe(true);
    expect(svc.listMemory('org_a', 'user_1')).toHaveLength(0);
  });
});
