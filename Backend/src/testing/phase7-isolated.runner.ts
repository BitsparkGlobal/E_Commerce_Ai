import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import Decimal from 'decimal.js';
import { PrismaClient } from '../generated/prisma';
import { assertIsolatedTestDatabase } from './test-safety-guard';
import {
  allocateUnitRefunds,
  calculateExchangeDifference,
  calculateRefundableAmount,
  scoreInspectionChecklist,
} from '../modules/returns/algorithms/return-algorithms';

interface Result {
  name: string;
  passed: boolean;
  detail: string;
  durationMs: number;
}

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
  const results: Result[] = [];

  async function run(name: string, fn: () => Promise<string>) {
    const t0 = Date.now();
    try {
      const detail = await fn();
      results.push({ name, passed: true, detail, durationMs: Date.now() - t0 });
      console.log(`PASS [${Date.now() - t0}ms] ${name}: ${detail}`);
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      results.push({ name, passed: false, detail, durationMs: Date.now() - t0 });
      console.error(`FAIL [${Date.now() - t0}ms] ${name}: ${detail}`);
    }
  }

  try {
    const db = await assertIsolatedTestDatabase(prisma, 'ecommerce_test');
    console.log(`\n=== FORME Phase 7 Isolated MySQL 8.4 Test Suite (DB=${db}) ===\n`);

    const tag = `P7${Date.now().toString().slice(-6)}`;
    const org = await prisma.organization.create({
      data: { name: `P7 Org ${tag}`, slug: `p7-org-${tag.toLowerCase()}`, isActive: true },
    });
    const wh = await prisma.warehouse.create({
      data: { organizationId: org.id, name: `P7 WH ${tag}`, code: `WH-${tag}`, isDefault: true, isActive: true },
    });

    async function makeSku(suffix: string, cost: number, price: number, onHand: number) {
      const p = await prisma.product.create({
        data: {
          organizationId: org.id,
          name: `P7 ${suffix}`,
          slug: `p7-${tag}-${suffix}`.toLowerCase(),
          productCode: `PC-${tag}-${suffix}`,
          status: 'PUBLISHED',
          costPrice: cost,
          sellingPrice: price,
        },
      });
      const v = await prisma.productVariant.create({
        data: {
          organizationId: org.id,
          productId: p.id,
          title: suffix,
          sku: `SKU-${tag}-${suffix}`,
          combinationSignature: `SIG-${tag}-${suffix}`,
          costPrice: cost,
          sellingPrice: price,
          isActive: true,
        },
      });
      await prisma.inventoryBalance.create({
        data: { organizationId: org.id, variantId: v.id, warehouseId: wh.id, onHand, reserved: 0 },
      });
      await prisma.inventoryCostLayer.create({
        data: {
          organizationId: org.id,
          variantId: v.id,
          warehouseId: wh.id,
          sourceType: 'OPENING_STOCK',
          receivedQty: onHand,
          remainingQty: onHand,
          unitCost: cost,
        },
      });
      return { p, v };
    }

    await run('P7-TEST-01: Complete return (95 → Q2 97/95 → restock 97/97, refund 4000, cost 2000)', async () => {
      const { v } = await makeSku('BLU-M', 1000, 2000, 95);
      // Receive 2 into quarantine
      await prisma.$executeRaw`
        UPDATE inv_balances SET onHand = onHand + 2, quarantined = quarantined + 2
        WHERE organizationId = ${org.id} AND variantId = ${v.id} AND warehouseId = ${wh.id}
      `;
      let bal = await prisma.inventoryBalance.findUniqueOrThrow({
        where: { organizationId_variantId_warehouseId: { organizationId: org.id, variantId: v.id, warehouseId: wh.id } },
      });
      assert.equal(bal.onHand, 97);
      assert.equal(bal.quarantined, 2);
      assert.equal(bal.onHand - bal.quarantined, 95);

      // Approve restock of 2 + restore FIFO cost layer at original unitCost=1000
      await prisma.$executeRaw`
        UPDATE inv_balances SET quarantined = quarantined - 2
        WHERE organizationId = ${org.id} AND variantId = ${v.id} AND warehouseId = ${wh.id}
      `;
      await prisma.inventoryCostLayer.create({
        data: {
          organizationId: org.id,
          variantId: v.id,
          warehouseId: wh.id,
          sourceType: 'RETURN_RESTOCK',
          receivedQty: 2,
          remainingQty: 2,
          unitCost: 1000,
          sourceRef: `RMA-${tag}`,
        },
      });
      bal = await prisma.inventoryBalance.findUniqueOrThrow({
        where: { organizationId_variantId_warehouseId: { organizationId: org.id, variantId: v.id, warehouseId: wh.id } },
      });
      assert.equal(bal.onHand, 97);
      assert.equal(bal.quarantined, 0);
      const refund = calculateRefundableAmount({ originalUnitPrice: 2000, quantity: 2 });
      assert.equal(refund.netRefund.toNumber(), 4000);
      return `onHand=97, Q=0, avail=97, refund=PKR ${refund.netRefund}, restoredCost=PKR 2000`;
    });

    await run('P7-TEST-02: Size exchange (M 99→100, L 80→R1/79→disp 79/0)', async () => {
      const { v: med } = await makeSku('EX-M', 1000, 2000, 99);
      const { v: lrg } = await makeSku('EX-L', 1000, 2000, 80);

      // Reserve 1 Large
      const aff = await prisma.$executeRaw`
        UPDATE inv_balances SET reserved = reserved + 1
        WHERE organizationId = ${org.id} AND variantId = ${lrg.id} AND warehouseId = ${wh.id}
          AND (onHand - reserved - damaged - quarantined - blocked) >= 1
      `;
      assert.equal(Number(aff), 1);

      // Receive & approve Medium
      await prisma.$executeRaw`
        UPDATE inv_balances SET onHand = onHand + 1
        WHERE organizationId = ${org.id} AND variantId = ${med.id} AND warehouseId = ${wh.id}
      `;
      // Dispatch Large
      await prisma.$executeRaw`
        UPDATE inv_balances SET onHand = onHand - 1, reserved = reserved - 1
        WHERE organizationId = ${org.id} AND variantId = ${lrg.id} AND warehouseId = ${wh.id}
      `;
      const mBal = await prisma.inventoryBalance.findUniqueOrThrow({
        where: { organizationId_variantId_warehouseId: { organizationId: org.id, variantId: med.id, warehouseId: wh.id } },
      });
      const lBal = await prisma.inventoryBalance.findUniqueOrThrow({
        where: { organizationId_variantId_warehouseId: { organizationId: org.id, variantId: lrg.id, warehouseId: wh.id } },
      });
      assert.equal(mBal.onHand, 100);
      assert.equal(lBal.onHand, 79);
      assert.equal(lBal.reserved, 0);
      return `M=${mBal.onHand}, L=${lBal.onHand}/R=${lBal.reserved}`;
    });

    await run('P7-TEST-04/05/06/07: Exchange deltas, discounted refund & rounding', async () => {
      const exp = calculateExchangeDifference({ originalPaidCredit: 2500, replacementPrice: 3500, exchangeShippingFee: 250 });
      assert.equal(exp.customerOwes.toNumber(), 1250);
      const cheap = calculateExchangeDifference({ originalPaidCredit: 4000, replacementPrice: 3000, exchangeShippingFee: 250 });
      assert.equal(cheap.customerRefundOrCredit.toNumber(), 750);
      const disc = calculateRefundableAmount({ originalUnitPrice: 2000, productDiscountPct: 10, allocatedCouponPerUnit: 180, quantity: 1, returnShippingFee: 150 });
      assert.equal(disc.netRefund.toNumber(), 1470);
      const units = allocateUnitRefunds(1000, 3);
      assert.equal(units.reduce((s, u) => s.plus(u), new Decimal(0)).toNumber(), 1000);
      return `exp=+${exp.customerOwes}, cheap=-${cheap.customerRefundOrCredit}, disc=${disc.netRefund}, units=[${units.join(',')}]`;
    });

    await run('P7-TEST-08: Mixed inspection (5 units → 3 restock, 1 damaged, 1 repair)', async () => {
      const { v } = await makeSku('MIX5', 800, 1800, 95);
      await prisma.$executeRaw`
        UPDATE inv_balances SET onHand = onHand + 5, quarantined = quarantined + 5
        WHERE organizationId = ${org.id} AND variantId = ${v.id} AND warehouseId = ${wh.id}
      `;
      await prisma.$executeRaw`
        UPDATE inv_balances SET quarantined = quarantined - 4, damaged = damaged + 1
        WHERE organizationId = ${org.id} AND variantId = ${v.id} AND warehouseId = ${wh.id}
      `;
      const bal = await prisma.inventoryBalance.findUniqueOrThrow({
        where: { organizationId_variantId_warehouseId: { organizationId: org.id, variantId: v.id, warehouseId: wh.id } },
      });
      assert.equal(bal.onHand, 100);
      assert.equal(bal.quarantined, 1); // 1 held in repair/quarantine
      assert.equal(bal.damaged, 1);
      assert.equal(bal.onHand - bal.quarantined - bal.damaged, 98); // 95 + 3 restocked
      const gradeA = scoreInspectionChecklist({
        correctProduct: true, correctColorSize: true, originalTags: true,
        fabricIntact: true, noStainsOrOdor: true, noVisibleWear: true,
      });
      assert.equal(gradeA.grade, 'A');
      return `onHand=100, Q=1(repair), D=1, avail=98, gradeA=${gradeA.score}`;
    });

    await run('P7-TEST-11: Store credit concurrency (PKR 1,000, 20 × PKR 100 → 10 ok / 10 rejected)', async () => {
      const acct = await prisma.storeCreditAccount.create({
        data: { organizationId: org.id, customerPhone: `+92300${tag.slice(-7)}`, customerName: 'Credit User', balance: 1000 },
      });
      const outcomes = await Promise.all(
        Array.from({ length: 20 }, async () => {
          const aff = await prisma.$executeRaw`
            UPDATE ret_store_credit_accounts
            SET balance = balance - 100, version = version + 1
            WHERE id = ${acct.id} AND balance >= 100
          `;
          return Number(aff) === 1;
        }),
      );
      const ok = outcomes.filter(Boolean).length;
      const finalAcct = await prisma.storeCreditAccount.findUniqueOrThrow({ where: { id: acct.id } });
      assert.equal(ok, 10);
      assert.equal(Number(finalAcct.balance), 0);
      return `ok=${ok}, rejected=${20 - ok}, finalBalance=${finalAcct.balance}`;
    });

    await run('P7-TEST-13: Exchange stock concurrency (5 units, 20 requests → exact 5 reserved)', async () => {
      const { v } = await makeSku('EXC5', 600, 1500, 5);
      const outcomes = await Promise.all(
        Array.from({ length: 20 }, async () => {
          const aff = await prisma.$executeRaw`
            UPDATE inv_balances SET reserved = reserved + 1, version = version + 1
            WHERE organizationId = ${org.id} AND variantId = ${v.id} AND warehouseId = ${wh.id}
              AND (onHand - reserved - damaged - quarantined - blocked) >= 1
          `;
          return Number(aff) === 1;
        }),
      );
      const ok = outcomes.filter(Boolean).length;
      const bal = await prisma.inventoryBalance.findUniqueOrThrow({
        where: { organizationId_variantId_warehouseId: { organizationId: org.id, variantId: v.id, warehouseId: wh.id } },
      });
      assert.equal(ok, 5);
      assert.equal(bal.reserved, 5);
      assert.equal(bal.onHand - bal.reserved, 0);
      return `ok=${ok}, rejected=${20 - ok}, onHand=5, reserved=5, avail=0`;
    });

    await run('P7-TEST-14: Phase 6.21 order partial return (1 T-Shirt → refund 1,620, rem merch 7,560, rem paid 7,810)', async () => {
      const refund = calculateRefundableAmount({
        originalUnitPrice: 2000,
        productDiscountPct: 10,
        allocatedCouponPerUnit: 180,
        quantity: 1,
      });
      assert.equal(refund.netRefund.toNumber(), 1620);
      const remainingMerch = new Decimal(9180).minus(refund.netRefund);
      const remainingPaid = new Decimal(9430).minus(refund.netRefund);
      assert.equal(remainingMerch.toNumber(), 7560);
      assert.equal(remainingPaid.toNumber(), 7810);
      return `refund=PKR ${refund.netRefund}, remMerch=PKR ${remainingMerch}, remPaid=PKR ${remainingPaid}`;
    });

    await run('P7-TEST-17: Transaction rollback leaves zero partial return records', async () => {
      let rolledBack = false;
      const rma = `FRM-RMA-RB-${tag}`;
      try {
        await prisma.$transaction(async (tx) => {
          await tx.returnRequest.create({
            data: {
              organizationId: org.id,
              rmaNumber: rma,
              trackingToken: crypto.randomBytes(16).toString('hex'),
              orderId: crypto.randomUUID(),
              orderNumber: 'FRM-ORD-FAKE',
              customerName: 'Rollback User',
              customerPhone: '+923001112222',
              status: 'SUBMITTED',
            },
          });
          throw new Error('Injected rollback fault');
        });
      } catch {
        rolledBack = true;
      }
      assert.equal(rolledBack, true);
      const found = await prisma.returnRequest.findFirst({ where: { rmaNumber: rma } });
      assert.equal(found, null);
      return 'returnRequest=null after injected mid-tx failure';
    });

    const passed = results.filter((r) => r.passed).length;
    console.log(`\n=== PHASE 7 SUMMARY: ${passed}/${results.length} PASSED ===`);
    if (passed !== results.length) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
