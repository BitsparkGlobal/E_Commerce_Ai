import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma';
import { assertIsolatedTestDatabase } from './test-safety-guard';

function makeClient(url: string) {
  const parsed = new URL(url);
  const adapter = new PrismaMariaDb({
    host: parsed.hostname,
    port: Number(parsed.port || 3306),
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: parsed.pathname.replace(/^\//, ''),
    connectionLimit: 30,
    allowPublicKeyRetrieval: true,
  });
  return new PrismaClient({ adapter });
}

async function main() {
  const url = process.env.DATABASE_URL;
  assert.ok(url, 'DATABASE_URL must be set to ecommerce_test');
  const prisma = makeClient(url);
  let passed = 0;

  async function run(name: string, fn: () => Promise<string>) {
    const t0 = Date.now();
    const detail = await fn();
    passed++;
    console.log(`PASS [${Date.now() - t0}ms] ${name}: ${detail}`);
  }

  try {
    const dbName = await assertIsolatedTestDatabase(prisma);
    console.log(`\n=== FORME Phase 8A.37–8A.45 Durable Aura & Qdrant Suite (DB=${dbName}) ===\n`);

    const orgA = await prisma.organization.create({
      data: { name: 'AURA Test Org A', slug: `aura-a-${randomUUID().slice(0, 8)}` },
    });
    const orgB = await prisma.organization.create({
      data: { name: 'AURA Test Org B', slug: `aura-b-${randomUUID().slice(0, 8)}` },
    });
    const user1 = randomUUID();
    const user2 = randomUUID();

    // 8A-MEM-01: Save durable preference, reconnect fresh client, verify survival
    await run('8A-MEM-01: Durable memory survives reconnect', async () => {
      await prisma.auraMemory.create({
        data: {
          organizationId: orgA.id,
          userId: user1,
          scope: 'USER_PREFERENCE',
          memoryKey: 'reporting_currency',
          memoryValue: 'Always use PKR with monthly comparisons',
        },
      });
      const fresh = makeClient(url);
      try {
        const found = await fresh.auraMemory.findUnique({
          where: {
            organizationId_userId_memoryKey: {
              organizationId: orgA.id,
              userId: user1,
              memoryKey: 'reporting_currency',
            },
          },
        });
        assert.equal(found?.memoryValue, 'Always use PKR with monthly comparisons');
        return 'Persisted across fresh PrismaClient connection';
      } finally {
        await fresh.$disconnect();
      }
    });

    // 8A-MEM-04/05: Private user & cross-org isolation
    await run('8A-MEM-04/05: User & org memory isolation', async () => {
      const otherUser = await prisma.auraMemory.findMany({
        where: { organizationId: orgA.id, userId: user2 },
      });
      const otherOrg = await prisma.auraMemory.findMany({
        where: { organizationId: orgB.id },
      });
      assert.equal(otherUser.length, 0);
      assert.equal(otherOrg.length, 0);
      return 'Zero cross-user or cross-org memory leakage';
    });

    // 8A-APR-01: 50 concurrent approval claims → exact 1 winner
    await run('8A-APR-01: 50 concurrent conditional approval claims → exact 1 APPROVED', async () => {
      const payload = { orderId: 'ORD-TEST-1', refundPkr: 1620 };
      const digest = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
      const approval = await prisma.auraApproval.create({
        data: {
          organizationId: orgA.id,
          requestedByUserId: user1,
          toolId: 'execute_refund_approval',
          title: 'Refund ORD-TEST-1',
          summary: 'PKR 1,620 refund approval test',
          riskLevel: 'LEVEL_5',
          payloadJson: payload,
          payloadDigest: digest,
          status: 'PENDING',
          idempotencyKey: `idem_${randomUUID()}`,
          expiresAt: new Date(Date.now() + 30 * 60_000),
        },
      });

      const results = await Promise.all(
        Array.from({ length: 50 }, () =>
          prisma.auraApproval.updateMany({
            where: {
              id: approval.id,
              organizationId: orgA.id,
              status: 'PENDING',
              payloadDigest: digest,
            },
            data: { status: 'APPROVED', decidedByUserId: user1, decidedAt: new Date() },
          }),
        ),
      );
      const winners = results.filter((r) => r.count === 1).length;
      assert.equal(winners, 1, `Expected 1 winner, got ${winners}`);
      return '50 concurrent claims → exactly 1 APPROVED';
    });

    // 8A-MEM-03: Delete memory cleanly
    await run('8A-MEM-03: Memory deletion removes durable row', async () => {
      const del = await prisma.auraMemory.deleteMany({
        where: { organizationId: orgA.id, userId: user1, memoryKey: 'reporting_currency' },
      });
      assert.equal(del.count, 1);
      return 'Deleted durable preference cleanly';
    });

    // 8A-QDR-01: Real Qdrant HTTP persistence roundtrip on isolated collection
    await run('8A-QDR-01: Real Qdrant HTTP create/upsert/search/delete', async () => {
      const qUrl = 'http://127.0.0.1:6333';
      const col = `aura_test_iso_${randomUUID().slice(0, 8)}`;
      const cRes = await fetch(`${qUrl}/collections/${col}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ vectors: { size: 4, distance: 'Cosine' } }),
      });
      assert.equal(cRes.status, 200);

      const uRes = await fetch(`${qUrl}/collections/${col}/points?wait=true`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          points: [
            { id: 1, vector: [1, 0, 0, 0], payload: { organizationId: orgA.id, title: 'Return Policy A' } },
            { id: 2, vector: [0.95, 0.05, 0, 0], payload: { organizationId: orgB.id, title: 'Return Policy B' } },
          ],
        }),
      });
      assert.equal(uRes.status, 200);

      const sRes = await fetch(`${qUrl}/collections/${col}/points/search`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          vector: [1, 0, 0, 0],
          limit: 5,
          with_payload: true,
          filter: { must: [{ key: 'organizationId', match: { value: orgA.id } }] },
        }),
      });
      const sJson = (await sRes.json()) as { result: Array<{ id: number; payload: { organizationId: string } }> };
      assert.equal(sJson.result.length, 1);
      assert.equal(sJson.result[0].id, 1);
      assert.equal(sJson.result[0].payload.organizationId, orgA.id);

      await fetch(`${qUrl}/collections/${col}`, { method: 'DELETE' });
      return `Qdrant verified with strict org filter on ${col}`;
    });

    // Clean up test orgs (cascades aura_* rows)
    await prisma.organization.deleteMany({ where: { id: { in: [orgA.id, orgB.id] } } });

    console.log(`\n=== PHASE 8A SUMMARY: ${passed}/5 PASSED, 0 FAILED ===`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('PHASE 8A TEST FAILED:', err);
  process.exit(1);
});
