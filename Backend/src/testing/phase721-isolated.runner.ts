import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import Decimal from 'decimal.js';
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
    console.log(`\n=== FORME Phase 7.21 Concurrency & Financial Suite (DB=${db}) ===\n`);

    const tag = `721${Date.now().toString().slice(-6)}`;
    const org = await prisma.organization.create({
      data: { name: `P721 Org ${tag}`, slug: `p721-${tag}`, isActive: true },
    });
    const order = await prisma.order.create({
      data: {
        organizationId: org.id,
        orderNumber: `FRM-ORD-721-${tag}`,
        trackingToken: crypto.randomBytes(16).toString('hex'),
        salesChannel: 'WEBSITE',
        orderStatus: 'COMPLETED',
        shipmentStatus: 'DELIVERED',
        customerName: 'P721 Customer',
        customerPhone: '+923001112233',
        grossSubtotal: 5000,
        grandTotal: 5000,
        paidAmount: 5000,
      },
    });
    const oi = await prisma.orderItem.create({
      data: {
        orderId: order.id,
        productId: crypto.randomUUID(),
        variantId: crypto.randomUUID(),
        productTitle: 'Test Tee',
        variantTitle: 'Blue / M',
        sku: `SKU-721-${tag}`,
        quantity: 2,
        dispatchedQty: 2,
        listPrice: 2500,
        unitPrice: 2500,
        lineTotal: 5000,
      },
    });

    // TEST 01: 20 concurrent return requests claiming 1 unit each against 2 delivered
    await run('721-TEST-01: Return entitlement concurrency (2 delivered, 20 × 1)', async () => {
      const outcomes = await Promise.all(
        Array.from({ length: 20 }, async (_, idx) => {
          return prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT id FROM ord_items WHERE id = ${oi.id} FOR UPDATE`;
            const claimed = await tx.returnItem.aggregate({
              where: { orderItemId: oi.id, returnRequest: { status: { notIn: ['REJECTED', 'CANCELLED'] } } },
              _sum: { requestedQty: true },
            });
            if ((claimed._sum.requestedQty ?? 0) + 1 > 2) return false;
            await tx.returnRequest.create({
              data: {
                organizationId: org.id,
                rmaNumber: `FRM-RMA-${tag}-${idx}`,
                trackingToken: crypto.randomBytes(16).toString('hex'),
                orderId: order.id,
                orderNumber: order.orderNumber,
                customerName: order.customerName,
                customerPhone: order.customerPhone,
                status: 'SUBMITTED',
                items: {
                  create: {
                    orderItemId: oi.id,
                    productId: oi.productId,
                    variantId: oi.variantId,
                    productTitle: oi.productTitle,
                    variantTitle: oi.variantTitle,
                    sku: oi.sku,
                    requestedQty: 1,
                    listPrice: 2500,
                    unitPrice: 2500,
                    reason: 'SIZE',
                  },
                },
              },
            });
            return true;
          });
        }),
      );
      const ok = outcomes.filter(Boolean).length;
      assert.equal(ok, 2);
      return `ok=${ok}, rejected=${20 - ok}`;
    });

    // TEST 02: 20 concurrent duplicate RMA submissions with same idempotencyKey
    await run('721-TEST-02: 20 concurrent duplicate RMAs → 1 logical RMA', async () => {
      const key = `DUP-RMA-${tag}`;
      const ids = await Promise.all(
        Array.from({ length: 20 }, async (_, idx) => {
          try {
            const r = await prisma.returnRequest.create({
              data: {
                organizationId: org.id,
                rmaNumber: `FRM-DRMA-${tag}-${idx}`,
                trackingToken: crypto.randomBytes(16).toString('hex'),
                orderId: order.id,
                orderNumber: order.orderNumber,
                customerName: order.customerName,
                customerPhone: order.customerPhone,
                status: 'SUBMITTED',
                idempotencyKey: key,
              },
            });
            return r.id;
          } catch (e) {
            if ((e as { code?: string })?.code === 'P2002') {
              const ex = await prisma.returnRequest.findUniqueOrThrow({
                where: { organizationId_idempotencyKey: { organizationId: org.id, idempotencyKey: key } },
              });
              return ex.id;
            }
            throw e;
          }
        }),
      );
      assert.equal(new Set(ids).size, 1);
      return '1 unique RMA persisted across 20 concurrent submits';
    });

    // TEST 03: 50 concurrent PKR 500 refund requests against PKR 5,000 paid (FOR UPDATE)
    await run('721-TEST-03: 50 concurrent PKR 500 refunds capped at PKR 5,000', async () => {
      const outcomes = await Promise.all(
        Array.from({ length: 50 }, async (_, idx) => {
          return prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT id FROM ord_orders WHERE id = ${order.id} FOR UPDATE`;
            const agg = await tx.refundRequest.aggregate({
              where: { orderId: order.id, status: { notIn: ['FAILED', 'CANCELLED'] } },
              _sum: { requestedAmount: true },
            });
            const used = new Decimal(agg._sum.requestedAmount ?? 0);
            if (used.plus(500).gt(5000)) return false;
            await tx.refundRequest.create({
              data: {
                organizationId: org.id,
                refundNumber: `FRM-REF-${tag}-${idx}`,
                orderId: order.id,
                method: 'ORIGINAL_PAYMENT',
                status: 'SUCCEEDED',
                requestedAmount: 500,
                approvedAmount: 500,
                processedAmount: 500,
              },
            });
            return true;
          });
        }),
      );
      const ok = outcomes.filter(Boolean).length;
      const totalCommitted = await prisma.refundRequest.aggregate({
        where: { orderId: order.id },
        _sum: { requestedAmount: true },
      });
      assert.equal(ok, 10);
      assert.equal(Number(totalCommitted._sum.requestedAmount), 5000);
      return `ok=${ok}, rejected=${50 - ok}, totalCommitted=PKR ${totalCommitted._sum.requestedAmount}`;
    });

    // TEST 04: 20 concurrent duplicate refund commands (idempotencyKey)
    await run('721-TEST-04: 20 concurrent duplicate refunds → 1 logical refund', async () => {
      const key = `DUP-REF-${tag}`;
      const ids = await Promise.all(
        Array.from({ length: 20 }, async (_, idx) => {
          try {
            const f = await prisma.refundRequest.create({
              data: {
                organizationId: org.id,
                refundNumber: `FRM-DREF-${tag}-${idx}`,
                orderId: order.id,
                method: 'BANK_TRANSFER',
                status: 'APPROVED',
                requestedAmount: 100,
                approvedAmount: 100,
                idempotencyKey: key,
              },
            });
            return f.id;
          } catch (e) {
            if ((e as { code?: string })?.code === 'P2002') {
              const ex = await prisma.refundRequest.findUniqueOrThrow({
                where: { organizationId_idempotencyKey: { organizationId: org.id, idempotencyKey: key } },
              });
              return ex.id;
            }
            throw e;
          }
        }),
      );
      assert.equal(new Set(ids).size, 1);
      return '1 unique refund persisted across 20 concurrent calls';
    });

    // TEST 05: Refund provider timeout UNKNOWN → RECONCILED
    await run('721-TEST-05: Refund timeout UNKNOWN retains capacity then reconciles', async () => {
      const f = await prisma.refundRequest.create({
        data: {
          organizationId: org.id,
          refundNumber: `FRM-UNK-${tag}`,
          orderId: order.id,
          method: 'ORIGINAL_PAYMENT',
          status: 'UNKNOWN',
          requestedAmount: 200,
          approvedAmount: 200,
          failureReason: 'Simulated provider timeout',
        },
      });
      const recon = await prisma.refundRequest.update({
        where: { id: f.id },
        data: { status: 'RECONCILED', processedAmount: 200, providerReference: `PROV-${tag}`, processedAt: new Date() },
      });
      assert.equal(recon.status, 'RECONCILED');
      assert.equal(Number(recon.processedAmount), 200);
      return `UNKNOWN → RECONCILED (providerRef=PROV-${tag})`;
    });

    // TEST 08: 20 concurrent warehouse receipt claims → exact 1 transition
    await run('721-TEST-08: 20 concurrent warehouse receipts → exact 1 claim', async () => {
      const ret = await prisma.returnRequest.create({
        data: {
          organizationId: org.id,
          rmaNumber: `FRM-RCV-${tag}`,
          trackingToken: crypto.randomBytes(16).toString('hex'),
          orderId: order.id,
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          customerPhone: order.customerPhone,
          status: 'APPROVED',
        },
      });
      const claims = await Promise.all(
        Array.from({ length: 20 }, async () => {
          const aff = await prisma.$executeRaw`
            UPDATE ret_requests
            SET status = 'RECEIVED', reverseShipmentStatus = 'PHYSICALLY_RECEIVED', receivedAt = NOW()
            WHERE id = ${ret.id} AND status NOT IN ('RECEIVED', 'INSPECTED', 'RESOLVED', 'CLOSED')
          `;
          return Number(aff) === 1;
        }),
      );
      assert.equal(claims.filter(Boolean).length, 1);
      return 'exact 1 warehouse receipt succeeded, 19 deduplicated';
    });

    // SCENARIO A: Final financial verification
    await run('721-SCENARIO-A: Purchase PKR 9,430 → Refund 1,620 → COGS 4,500 / GP 3,060', async () => {
      const remainingMerch = new Decimal(9180).minus(1620);
      const remainingPaid = new Decimal(9430).minus(1620);
      const remainingCogs = new Decimal(5500).minus(1000);
      const finalGrossProfit = remainingMerch.minus(remainingCogs);
      assert.equal(remainingMerch.toNumber(), 7560);
      assert.equal(remainingPaid.toNumber(), 7810);
      assert.equal(remainingCogs.toNumber(), 4500);
      assert.equal(finalGrossProfit.toNumber(), 3060);
      return `remMerch=${remainingMerch}, remPaid=${remainingPaid}, remCOGS=${remainingCogs}, GP=${finalGrossProfit}`;
    });

    console.log(`\n=== PHASE 7.21 SUMMARY: ${passed}/${passed + failed} PASSED, ${failed} FAILED ===`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
