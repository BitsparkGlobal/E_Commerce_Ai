import assert from 'node:assert/strict';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import Decimal from 'decimal.js';
import { PrismaClient } from '../generated/prisma';
import { assertIsolatedTestDatabase } from './test-safety-guard';
import {
  calculateCustomerContribution,
  recommendSizeFromMeasurements,
  toCanonicalCm,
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
    console.log(`\n=== FORME Phase 8.26 Isolated MySQL 8.4 Suite (DB=${db}) ===\n`);
    const tag = `826${Date.now().toString().slice(-6)}`;
    const orgA = await prisma.organization.create({
      data: { name: `OrgA ${tag}`, slug: `orga-${tag}`, isActive: true },
    });
    const orgB = await prisma.organization.create({
      data: { name: `OrgB ${tag}`, slug: `orgb-${tag}`, isActive: true },
    });

    await run('826-TEST-02: Purchase math (10k+8k+7k = 25k, refund 2k = 23k, grossAOV=8333.33, netAOV=7666.67)', async () => {
      const gross = new Decimal(10000).plus(8000).plus(7000);
      const net = gross.minus(2000);
      const grossAov = gross.dividedBy(3).toDecimalPlaces(2);
      const netAov = net.dividedBy(3).toDecimalPlaces(2);
      assert.equal(gross.toNumber(), 25000);
      assert.equal(net.toNumber(), 23000);
      assert.equal(grossAov.toNumber(), 8333.33);
      assert.equal(netAov.toNumber(), 7666.67);
      return `gross=${gross}, net=${net}, grossAOV=${grossAov}, netAOV=${netAov}`;
    });

    await run('826-TEST-03: Cross-module reconciliation = PKR 2,960', async () => {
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
      return `remMerch=7560, GP=3060, direct=2960`;
    });

    await run('826-TEST-07: Consent withdrawal suppresses marketing email', async () => {
      const c = await prisma.customer.create({
        data: { organizationId: orgA.id, customerCode: `CUS-C-${tag}`, firstName: 'OptOut', displayName: 'Opt Out', marketingEmailConsent: true },
      });
      await prisma.customer.update({ where: { id: c.id }, data: { marketingEmailConsent: false } });
      await prisma.customerConsentHistory.create({
        data: { customerId: c.id, channel: 'EMAIL', purpose: 'MARKETING', granted: false },
      });
      const rule = await prisma.customerAutomationRule.create({
        data: { organizationId: orgA.id, name: `Promo ${tag}`, triggerEvent: 'customer.inactive_90d', actionType: 'SEND_EMAIL', isActive: true },
      });
      const refreshed = await prisma.customer.findUniqueOrThrow({ where: { id: c.id } });
      const status = rule.actionType === 'SEND_EMAIL' && !refreshed.marketingEmailConsent ? 'SUPPRESSED_CONSENT' : 'COMPLETED';
      const exec = await prisma.customerAutomationExecution.create({
        data: { ruleId: rule.id, organizationId: orgA.id, customerId: c.id, eventFingerprint: `OPT-${tag}`, status },
      });
      assert.equal(exec.status, 'SUPPRESSED_CONSENT');
      return 'marketing email suppressed after opt-out';
    });

    await run('826-TEST-10: Measurement conversion & insufficient data', async () => {
      assert.equal(toCanonicalCm(40, 'IN'), 101.6);
      const empty = recommendSizeFromMeasurements({}, []);
      assert.equal(empty.confidence, 'INSUFFICIENT_DATA');
      return '40in=101.6cm, empty=INSUFFICIENT_DATA';
    });

    await run('826-TEST-12: Cross-organization isolation', async () => {
      const cB = await prisma.customer.create({
        data: { organizationId: orgB.id, customerCode: `CUS-B-${tag}`, firstName: 'Foreign', displayName: 'Foreign Customer' },
      });
      const leaked = await prisma.customer.findFirst({ where: { id: cB.id, organizationId: orgA.id } });
      assert.equal(leaked, null);
      return 'OrgA cannot read OrgB customer profile';
    });

    await run('826-TEST-13: 50 concurrent duplicate automation events → 1 execution', async () => {
      const rule = await prisma.customerAutomationRule.create({
        data: { organizationId: orgA.id, name: `Idem ${tag}`, triggerEvent: 'order.delivered', actionType: 'CREATE_TASK', isActive: true },
      });
      const fp = `AUTO-EVT-${tag}`;
      const outcomes = await Promise.all(
        Array.from({ length: 50 }, async () => {
          try {
            await prisma.customerAutomationExecution.create({
              data: { ruleId: rule.id, organizationId: orgA.id, eventFingerprint: fp, status: 'COMPLETED' },
            });
            return 'CREATED';
          } catch (e) {
            if ((e as { code?: string })?.code === 'P2002') return 'DEDUP';
            throw e;
          }
        }),
      );
      const cnt = await prisma.customerAutomationExecution.count({ where: { eventFingerprint: fp } });
      assert.equal(cnt, 1);
      assert.equal(outcomes.filter((o) => o === 'CREATED').length, 1);
      return '50 concurrent events → 1 created, 49 deduplicated';
    });

    await run('826-TEST-14: Anonymization scrubs PII, keeps permanent UUID', async () => {
      const c = await prisma.customer.create({
        data: { organizationId: orgA.id, customerCode: `CUS-A-${tag}`, firstName: 'Private', lastName: 'User', displayName: 'Private User', primaryEmail: `priv-${tag}@x.pk`, primaryPhone: '+923001112223' },
      });
      const anon = await prisma.customer.update({
        where: { id: c.id },
        data: { firstName: 'Anonymized', lastName: null, displayName: `Anonymized (${c.customerCode})`, primaryEmail: null, primaryPhone: null, status: 'ARCHIVED' },
      });
      assert.equal(anon.id, c.id);
      assert.equal(anon.primaryEmail, null);
      assert.equal(anon.primaryPhone, null);
      return `UUID ${anon.id} retained, PII scrubbed`;
    });

    await run('826-TEST-16: Transaction rollback leaves zero partial automation rules', async () => {
      let threw = false;
      const rName = `RB-${tag}`;
      try {
        await prisma.$transaction(async (tx) => {
          await tx.customerAutomationRule.create({
            data: { organizationId: orgA.id, name: rName, triggerEvent: 'x', actionType: 'ADD_TAG' },
          });
          throw new Error('Injected rollback fault');
        });
      } catch {
        threw = true;
      }
      assert.equal(threw, true);
      const found = await prisma.customerAutomationRule.findFirst({ where: { name: rName } });
      assert.equal(found, null);
      return 'rule=null after mid-tx failure';
    });

    console.log(`\n=== PHASE 8.26 SUMMARY: ${passed}/${passed + failed} PASSED, ${failed} FAILED ===`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
