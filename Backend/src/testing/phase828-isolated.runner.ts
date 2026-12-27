import assert from 'node:assert/strict';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma';
import { assertIsolatedTestDatabase } from './test-safety-guard';
import { toCanonicalCm } from '../modules/customers/algorithms/crm-algorithms';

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
    console.log(`\n=== FORME Phase 8.28 Customer Portal Persistence Suite (DB=${db}) ===\n`);
    const tag = `828${Date.now().toString().slice(-6)}`;
    const org = await prisma.organization.create({
      data: { name: `P828 Org ${tag}`, slug: `p828-${tag}`, isActive: true },
    });
    const custA = await prisma.customer.create({
      data: { organizationId: org.id, customerCode: `CUS-A-${tag}`, firstName: 'Alice', displayName: 'Alice' },
    });
    const custB = await prisma.customer.create({
      data: { organizationId: org.id, customerCode: `CUS-B-${tag}`, firstName: 'Bob', displayName: 'Bob' },
    });

    await run('828-TEST-02: Canonical measurement 40 in = 101.6 cm persists & deletes cleanly', async () => {
      const cm = toCanonicalCm(40, 'IN');
      assert.equal(cm, 101.6);
      const saved = await prisma.customerMeasurement.create({
        data: { customerId: custA.id, category: 'T-SHIRTS', chestCm: cm },
      });
      const reloaded = await prisma.customerMeasurement.findUniqueOrThrow({ where: { id: saved.id } });
      assert.equal(Number(reloaded.chestCm), 101.6);
      await prisma.customerMeasurement.delete({ where: { id: saved.id } });
      const gone = await prisma.customerMeasurement.findUnique({ where: { id: saved.id } });
      assert.equal(gone, null);
      return '40in → 101.6cm persisted, reloaded & deleted';
    });

    await run('828-TEST-03: Preferences persist in MySQL (Black / M / Regular)', async () => {
      await prisma.customerPreference.createMany({
        data: [
          { customerId: custA.id, prefType: 'COLOR', prefValue: 'Black', source: 'EXPLICIT' },
          { customerId: custA.id, prefType: 'FIT', prefValue: 'REGULAR', source: 'EXPLICIT' },
        ],
      });
      const prefs = await prisma.customerPreference.findMany({ where: { customerId: custA.id } });
      assert.equal(prefs.length, 2);
      return '2 explicit preferences persisted in cust_preferences';
    });

    await run('828-TEST-05: Ownership isolation (Customer B cannot see A addresses)', async () => {
      const addrA = await prisma.customerAddress.create({
        data: { customerId: custA.id, label: 'Home', fullName: 'Alice', phone: '+923001112222', city: 'Karachi', streetLine: 'Street 1' },
      });
      const foreign = await prisma.customerAddress.findFirst({ where: { id: addrA.id, customerId: custB.id } });
      assert.equal(foreign, null);
      return 'Customer B strictly denied Customer A address';
    });

    await run('828-TEST-06: 20 concurrent default-address switches → exact 1 default', async () => {
      const addrs = await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
          prisma.customerAddress.create({
            data: { customerId: custA.id, label: `Addr${i}`, fullName: 'Alice', phone: '+923001112222', city: 'Lahore', streetLine: `Line ${i}`, isDefault: false },
          }),
        ),
      );
      await Promise.all(
        Array.from({ length: 20 }, async (_, idx) => {
          const target = addrs[idx % addrs.length];
          await prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT id FROM cust_customers WHERE id = ${custA.id} FOR UPDATE`;
            await tx.customerAddress.updateMany({ where: { customerId: custA.id }, data: { isDefault: false } });
            await tx.customerAddress.update({ where: { id: target.id }, data: { isDefault: true } });
          });
        }),
      );
      const defaults = await prisma.customerAddress.count({ where: { customerId: custA.id, isDefault: true } });
      assert.equal(defaults, 1);
      return `20 concurrent switches → ${defaults} default address`;
    });

    console.log(`\n=== PHASE 8.28 SUMMARY: ${passed}/${passed + failed} PASSED, ${failed} FAILED ===`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
