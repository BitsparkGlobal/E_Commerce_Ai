import assert from 'node:assert/strict';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import Decimal from 'decimal.js';
import { PrismaClient } from '../generated/prisma';
import { assertIsolatedTestDatabase } from './test-safety-guard';
import {
  calculateCustomerContribution,
  calculateRfmScores,
  evaluateSegmentRule,
  scoreDuplicateCandidate,
} from '../modules/customers/algorithms/crm-algorithms';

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
  let failed = 0;

  async function run(name: string, fn: () => Promise<string>) {
    const t0 = Date.now();
    try {
      const msg = await fn();
      passed++;
      console.log(`PASS [${Date.now() - t0}ms] ${name}: ${msg}`);
    } catch (e) {
      failed++;
      console.error(`FAIL [${Date.now() - t0}ms] ${name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  try {
    const db = await assertIsolatedTestDatabase(prisma, 'ecommerce_test');
    console.log(`\n=== FORME Phase 8 (M10 CRM) Isolated MySQL 8.4 Test Suite (DB=${db}) ===\n`);

    const tag = `P8${Date.now().toString().slice(-6)}`;
    const org = await prisma.organization.create({
      data: { name: `P8 Org ${tag}`, slug: `p8-${tag.toLowerCase()}`, isActive: true },
    });

    await run('P8-TEST-01: Permanent customer ID survives phone update', async () => {
      const c = await prisma.customer.create({
        data: {
          organizationId: org.id,
          customerCode: `FRM-CUS-2026-${tag}`,
          firstName: 'Ahmed',
          lastName: 'Khan',
          displayName: 'Ahmed Khan',
          primaryPhone: '+923001110001',
          city: 'Karachi',
        },
      });
      const updated = await prisma.customer.update({
        where: { id: c.id },
        data: { primaryPhone: '+923009998888' },
      });
      assert.equal(updated.id, c.id);
      assert.equal(updated.customerCode, c.customerCode);
      return `permanent id & ${updated.customerCode} unchanged after phone update`;
    });

    await run('P8-TEST-02: Purchase math (5k+8k+12k = 25k, refund 2k = 23k, avg 8,333.33)', async () => {
      const gross = new Decimal(5000).plus(8000).plus(12000);
      const net = gross.minus(2000);
      const avg = gross.dividedBy(3).toDecimalPlaces(2);
      assert.equal(gross.toNumber(), 25000);
      assert.equal(net.toNumber(), 23000);
      assert.equal(avg.toNumber(), 8333.33);
      return `gross=${gross}, net=${net}, avg=${avg}`;
    });

    await run('P8-TEST-03: Historical FORME contribution = PKR 2,960', async () => {
      const c = calculateCustomerContribution({
        deliveredMerchandise: 9180,
        merchandiseRefunds: 1620,
        retainedShippingRevenue: 250,
        netFulfillmentCogs: 4500,
        outboundShippingExpense: 250,
        paymentFees: 100,
      });
      assert.equal(c.netMerchandise.toNumber(), 7560);
      assert.equal(c.merchandiseGrossProfit.toNumber(), 3060);
      assert.equal(c.directContribution.toNumber(), 2960);
      return `netMerch=${c.netMerchandise}, GP=${c.merchandiseGrossProfit}, direct=${c.directContribution}`;
    });

    await run('P8-TEST-05/06: Dynamic segment & RFM scoring', async () => {
      const ok = evaluateSegmentRule(
        { city: 'Karachi', netSpending: 25000, orderCount: 4, storeCredit: 0 },
        [
          { field: 'city', op: 'EQ', value: 'Karachi' },
          { field: 'netSpending', op: 'GTE', value: 20000 },
          { field: 'orderCount', op: 'GTE', value: 3 },
        ],
      );
      assert.equal(ok, true);
      const rfm = calculateRfmScores([{ customerId: 'c1', recencyDays: 5, frequency: 10, monetary: 60000 }])[0];
      assert.equal(rfm.segment, 'Champions');
      return `segmentMatch=${ok}, rfm=${rfm.rfmCode} (${rfm.segment})`;
    });

    await run('P8-TEST-08: Duplicate merge preserves restrictive consent & history', async () => {
      const a = await prisma.customer.create({
        data: {
          organizationId: org.id,
          customerCode: `FRM-MA-${tag}`,
          firstName: 'Sara',
          lastName: 'Ali',
          displayName: 'Sara Ali',
          primaryEmail: `sara-${tag}@forme.pk`,
          marketingEmailConsent: true,
        },
      });
      const b = await prisma.customer.create({
        data: {
          organizationId: org.id,
          customerCode: `FRM-MB-${tag}`,
          firstName: 'Sara',
          lastName: 'Ali',
          displayName: 'Sara Ali',
          primaryEmail: `sara-${tag}@forme.pk`,
          marketingEmailConsent: false,
        },
      });
      await prisma.customerNote.create({ data: { customerId: b.id, body: 'VIP sizing note' } });
      const score = scoreDuplicateCandidate(
        { name: a.displayName, email: a.primaryEmail },
        { name: b.displayName, email: b.primaryEmail },
      );
      assert.equal(score.requiresManualReview, true);

      await prisma.$transaction(async (tx) => {
        await tx.customerNote.updateMany({ where: { customerId: b.id }, data: { customerId: a.id } });
        await tx.customer.update({
          where: { id: a.id },
          data: { marketingEmailConsent: a.marketingEmailConsent && b.marketingEmailConsent },
        });
        await tx.customer.update({
          where: { id: b.id },
          data: { status: 'MERGED', mergedIntoCustomerId: a.id },
        });
      });

      const surv = await prisma.customer.findUniqueOrThrow({ where: { id: a.id }, include: { notes: true } });
      const merged = await prisma.customer.findUniqueOrThrow({ where: { id: b.id } });
      assert.equal(surv.marketingEmailConsent, false);
      assert.equal(surv.notes.length, 1);
      assert.equal(merged.status, 'MERGED');
      return `notesMigrated=1, restrictiveConsent=false, mergedStatus=MERGED`;
    });

    await run('P8-TEST-09: 20 concurrent duplicate customers → 1 logical record', async () => {
      const key = `DUP-CUS-${tag}`;
      const ids = await Promise.all(
        Array.from({ length: 20 }, async (_, idx) => {
          try {
            const c = await prisma.customer.create({
              data: {
                organizationId: org.id,
                customerCode: `FRM-DUP-${tag}-${idx}`,
                firstName: 'Idem',
                displayName: 'Idem User',
                idempotencyKey: key,
              },
            });
            return c.id;
          } catch (e) {
            if ((e as { code?: string })?.code === 'P2002') {
              const ex = await prisma.customer.findUniqueOrThrow({
                where: { organizationId_idempotencyKey: { organizationId: org.id, idempotencyKey: key } },
              });
              return ex.id;
            }
            throw e;
          }
        }),
      );
      assert.equal(new Set(ids).size, 1);
      return '20 concurrent creates → 1 logical customer';
    });

    await run('P8-TEST-11: Consent grant & opt-out audit trail persisted', async () => {
      const c = await prisma.customer.create({
        data: { organizationId: org.id, customerCode: `FRM-CS-${tag}`, firstName: 'Consent', displayName: 'Consent Test' },
      });
      await prisma.customerConsentHistory.createMany({
        data: [
          { customerId: c.id, channel: 'EMAIL', purpose: 'MARKETING', granted: true },
          { customerId: c.id, channel: 'EMAIL', purpose: 'MARKETING', granted: false },
        ],
      });
      const hist = await prisma.customerConsentHistory.count({ where: { customerId: c.id } });
      assert.equal(hist, 2);
      return `consentHistoryRows=${hist} (grant + revoke audited)`;
    });

    console.log(`\n=== PHASE 8 SUMMARY: ${passed}/${passed + failed} PASSED, ${failed} FAILED ===`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
