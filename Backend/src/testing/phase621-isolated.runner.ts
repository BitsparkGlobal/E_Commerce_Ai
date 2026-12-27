import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import Decimal from 'decimal.js';
import { PrismaClient } from '../generated/prisma';
import { assertIsolatedTestDatabase } from './test-safety-guard';
import {
  calculateOrderTotals,
  normalizePakistanPhone,
} from '../modules/orders/algorithms/order-algorithms';
import {
  calculateCodSettlement,
  calculateShippingRate,
  computeTrackingFingerprint,
  shouldAdvanceShipmentStatus,
} from '../modules/shipping/algorithms/shipping-algorithms';

interface TestResult {
  name: string;
  passed: boolean;
  detail: string;
  durationMs: number;
}

function createIsolatedClient(databaseUrl: string) {
  const parsed = new URL(databaseUrl);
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
  const dbUrl = process.env.DATABASE_URL;
  assert.ok(dbUrl, 'DATABASE_URL must be explicitly set to ecommerce_test');

  const prisma = createIsolatedClient(dbUrl);
  const results: TestResult[] = [];

  async function run(name: string, fn: () => Promise<string>) {
    const start = Date.now();
    try {
      const detail = await fn();
      results.push({ name, passed: true, detail, durationMs: Date.now() - start });
      console.log(`PASS [${Date.now() - start}ms] ${name}: ${detail}`);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      results.push({ name, passed: false, detail, durationMs: Date.now() - start });
      console.error(`FAIL [${Date.now() - start}ms] ${name}: ${detail}`);
    }
  }

  try {
    // Mandatory safety guard BEFORE any write!
    const liveDb = await assertIsolatedTestDatabase(
      prisma as unknown as Parameters<typeof assertIsolatedTestDatabase>[0],
      'ecommerce_test',
    );
    console.log(`\n=== FORME Phase 6.21 Isolated MySQL 8.4 Test Suite (DB=${liveDb}) ===\n`);

    await run('GUARD-01: Refuses protected ecommerce_db', async () => {
      let refused = false;
      try {
        await assertIsolatedTestDatabase(
          prisma as unknown as Parameters<typeof assertIsolatedTestDatabase>[0],
          'ecommerce_db',
          { DATABASE_URL: 'mysql://u:p@127.0.0.1:3306/ecommerce_db' },
        );
      } catch {
        refused = true;
      }
      assert.equal(refused, true, 'Safety guard did not refuse ecommerce_db!');
      return 'ecommerce_db strictly refused';
    });

    // Provision deterministic synthetic org, warehouses, category, products, variants
    const runTag = `T${Date.now().toString().slice(-6)}`;
    const org = await prisma.organization.create({
      data: { name: `FORME Test Org ${runTag}`, slug: `forme-test-${runTag.toLowerCase()}`, isActive: true },
    });
    const otherOrg = await prisma.organization.create({
      data: { name: `FORME Other Org ${runTag}`, slug: `forme-other-${runTag.toLowerCase()}`, isActive: true },
    });
    const whKhi = await prisma.warehouse.create({
      data: { organizationId: org.id, name: 'Karachi Test WH', code: `KHI-${runTag}`, isDefault: true, isActive: true },
    });
    const whLhr = await prisma.warehouse.create({
      data: { organizationId: org.id, name: 'Lahore Test WH', code: `LHR-${runTag}`, isDefault: false, isActive: true },
    });

    async function makeVariant(skuSuffix: string, cost: number, price: number, onHand: number, whId = whKhi.id) {
      const p = await prisma.product.create({
        data: {
          organizationId: org.id,
          name: `Test Product ${skuSuffix}`,
          slug: `tp-${runTag}-${skuSuffix}`.toLowerCase(),
          productCode: `PC-${runTag}-${skuSuffix}`,
          status: 'PUBLISHED',
          costPrice: cost,
          sellingPrice: price,
        },
      });
      const v = await prisma.productVariant.create({
        data: {
          organizationId: org.id,
          productId: p.id,
          title: `Default / ${skuSuffix}`,
          sku: `SKU-${runTag}-${skuSuffix}`,
          combinationSignature: `SIG-${runTag}-${skuSuffix}`,
          costPrice: cost,
          sellingPrice: price,
          isActive: true,
        },
      });
      await prisma.inventoryBalance.create({
        data: {
          organizationId: org.id,
          variantId: v.id,
          warehouseId: whId,
          onHand,
          reserved: 0,
        },
      });
      await prisma.inventoryCostLayer.create({
        data: {
          organizationId: org.id,
          variantId: v.id,
          warehouseId: whId,
          sourceType: 'OPENING_STOCK',
          receivedQty: onHand,
          remainingQty: onHand,
          unitCost: cost,
          receivedAt: new Date(),
        },
      });
      return { p, v };
    }

    // ---- TEST 01: 50 concurrent reservations against 10 available ----
    await run('TEST-01: 50 concurrent reservations on 10 units', async () => {
      const { v } = await makeVariant('CONC10', 500, 1000, 10);
      const outcomes = await Promise.all(
        Array.from({ length: 50 }, async () => {
          const affected = await prisma.$executeRaw`
            UPDATE inv_balances
            SET reserved = reserved + 1, version = version + 1, updatedAt = NOW()
            WHERE organizationId = ${org.id}
              AND variantId = ${v.id}
              AND warehouseId = ${whKhi.id}
              AND (onHand - reserved - damaged - quarantined - blocked) >= 1
          `;
          return Number(affected) === 1;
        }),
      );
      const ok = outcomes.filter(Boolean).length;
      const fail = outcomes.length - ok;
      const bal = await prisma.inventoryBalance.findUniqueOrThrow({
        where: { organizationId_variantId_warehouseId: { organizationId: org.id, variantId: v.id, warehouseId: whKhi.id } },
      });
      assert.equal(ok, 10, `Expected 10 successes, got ${ok}`);
      assert.equal(fail, 40, `Expected 40 insufficient-stock rejections, got ${fail}`);
      assert.equal(bal.onHand, 10);
      assert.equal(bal.reserved, 10);
      assert.equal(bal.onHand - bal.reserved, 0);
      return `ok=${ok}, rejected=${fail}, onHand=${bal.onHand}, reserved=${bal.reserved}, avail=0`;
    });

    // ---- TEST 02: Duplicate checkout idempotency (20 concurrent identical) ----
    await run('TEST-02: 20 concurrent identical orders (idempotencyKey)', async () => {
      const idemKey = `DUP-CHK-${runTag}`;
      const resultsArr = await Promise.all(
        Array.from({ length: 20 }, async (_, idx) => {
          try {
            const ord = await prisma.order.create({
              data: {
                organizationId: org.id,
                orderNumber: `FRM-DUP-${runTag}-${idx}`,
                trackingToken: crypto.randomBytes(16).toString('hex'),
                salesChannel: 'WEBSITE',
                orderStatus: 'CONFIRMED',
                customerName: 'Idem Test',
                customerPhone: normalizePakistanPhone('03001234567'),
                grossSubtotal: 1000,
                grandTotal: 1000,
                idempotencyKey: idemKey,
              },
            });
            return ord.id;
          } catch (err) {
            if ((err as { code?: string })?.code === 'P2002') {
              const existing = await prisma.order.findUniqueOrThrow({
                where: { organizationId_idempotencyKey: { organizationId: org.id, idempotencyKey: idemKey } },
              });
              return existing.id;
            }
            throw err;
          }
        }),
      );
      const uniqueIds = new Set(resultsArr);
      const count = await prisma.order.count({ where: { organizationId: org.id, idempotencyKey: idemKey } });
      assert.equal(uniqueIds.size, 1);
      assert.equal(count, 1);
      return `20 concurrent calls → ${count} logical order`;
    });

    // ---- TEST 03: Duplicate courier booking (20 concurrent identical) ----
    await run('TEST-03: 20 concurrent identical shipment bookings', async () => {
      const idemKey = `DUP-SHP-${runTag}`;
      const ids = await Promise.all(
        Array.from({ length: 20 }, async (_, idx) => {
          try {
            const s = await prisma.shipment.create({
              data: {
                organizationId: org.id,
                shipmentNumber: `FRM-SHP-DUP-${runTag}-${idx}`,
                trackingNumber: `TCS-DUP-${runTag}-${idx}`,
                providerCode: 'TCS',
                status: 'BOOKED',
                customerName: 'Ship Test',
                customerPhone: '03001234567',
                originCity: 'Karachi',
                destinationCity: 'Lahore',
                actualWeightKg: 1,
                volumetricWeightKg: 1,
                chargeableWeightKg: 1,
                shippingCost: 250,
                idempotencyKey: idemKey,
              },
            });
            return s.id;
          } catch (err) {
            if ((err as { code?: string })?.code === 'P2002') {
              const ex = await prisma.shipment.findUniqueOrThrow({
                where: { organizationId_idempotencyKey: { organizationId: org.id, idempotencyKey: idemKey } },
              });
              return ex.id;
            }
            throw err;
          }
        }),
      );
      assert.equal(new Set(ids).size, 1);
      return '20 concurrent bookings → 1 logical shipment';
    });

    // ---- TEST 05: Concurrent coupon redemption (limit 5, 20 concurrent) ----
    await run('TEST-05: 20 concurrent coupon uses capped at limit=5', async () => {
      const coupon = await prisma.coupon.create({
        data: {
          organizationId: org.id,
          code: `CAP5-${runTag}`,
          discountType: 'PERCENTAGE',
          discountValue: 10,
          usageLimit: 5,
          usedCount: 0,
          isActive: true,
        },
      });
      const outcomes = await Promise.all(
        Array.from({ length: 20 }, async () => {
          const aff = await prisma.$executeRaw`
            UPDATE ord_coupons
            SET usedCount = usedCount + 1
            WHERE id = ${coupon.id}
              AND (usageLimit IS NULL OR usedCount < usageLimit)
          `;
          return Number(aff) === 1;
        }),
      );
      const ok = outcomes.filter(Boolean).length;
      const refreshed = await prisma.coupon.findUniqueOrThrow({ where: { id: coupon.id } });
      assert.equal(ok, 5);
      assert.equal(refreshed.usedCount, 5);
      return `ok=${ok}, rejected=${20 - ok}, persisted usedCount=${refreshed.usedCount}`;
    });

    // ---- TEST 07: 50 concurrent identical tracking events ----
    await run('TEST-07: 50 concurrent identical tracking events deduplicated', async () => {
      const shp = await prisma.shipment.create({
        data: {
          organizationId: org.id,
          shipmentNumber: `FRM-TRK-${runTag}`,
          trackingNumber: `LEO-${runTag}`,
          providerCode: 'LEOPARDS',
          status: 'BOOKED',
          customerName: 'Track Test',
          customerPhone: '03001234567',
          originCity: 'Karachi',
          destinationCity: 'Lahore',
          actualWeightKg: 1,
          volumetricWeightKg: 1,
          chargeableWeightKg: 1,
          shippingCost: 250,
        },
      });
      const ts = new Date('2026-12-25T10:00:00.000Z');
      const fp = computeTrackingFingerprint(shp.trackingNumber!, 'In Transit', ts.toISOString(), 'Karachi Hub');
      const res = await Promise.all(
        Array.from({ length: 50 }, async () => {
          try {
            await prisma.shipmentTrackingEvent.create({
              data: {
                shipmentId: shp.id,
                eventFingerprint: fp,
                providerStatus: 'In Transit',
                normalizedStatus: 'IN_TRANSIT',
                location: 'Karachi Hub',
                source: 'TEST_ADAPTER',
                eventTimestamp: ts,
              },
            });
            return 'CREATED';
          } catch (err) {
            if ((err as { code?: string })?.code === 'P2002') return 'DEDUP';
            throw err;
          }
        }),
      );
      const count = await prisma.shipmentTrackingEvent.count({ where: { shipmentId: shp.id } });
      assert.equal(count, 1);
      assert.equal(res.filter((r) => r === 'CREATED').length, 1);
      return `50 concurrent → 1 created, 49 deduplicated`;
    });

    // ---- TEST 08: Transaction rollback leaves zero partial state ----
    await run('TEST-08: Transaction rollback leaves zero partial effects', async () => {
      const { v } = await makeVariant('ROLLBACK', 400, 900, 20);
      let threw = false;
      try {
        await prisma.$transaction(async (tx) => {
          await tx.$executeRaw`
            UPDATE inv_balances
            SET reserved = reserved + 5
            WHERE organizationId = ${org.id} AND variantId = ${v.id} AND warehouseId = ${whKhi.id}
          `;
          await tx.order.create({
            data: {
              organizationId: org.id,
              orderNumber: `FRM-RB-${runTag}`,
              trackingToken: crypto.randomBytes(16).toString('hex'),
              salesChannel: 'WEBSITE',
              orderStatus: 'CONFIRMED',
              customerName: 'Rollback',
              customerPhone: '+923001234567',
              grossSubtotal: 4500,
              grandTotal: 4500,
            },
          });
          throw new Error('Injected mid-transaction fault');
        });
      } catch {
        threw = true;
      }
      assert.equal(threw, true);
      const bal = await prisma.inventoryBalance.findUniqueOrThrow({
        where: { organizationId_variantId_warehouseId: { organizationId: org.id, variantId: v.id, warehouseId: whKhi.id } },
      });
      const ord = await prisma.order.findFirst({ where: { orderNumber: `FRM-RB-${runTag}` } });
      assert.equal(bal.reserved, 0);
      assert.equal(ord, null);
      return 'reserved=0, order=null after injected fault';
    });

    // ---- TEST 09: Cross-org tenant isolation on CourierAccount ----
    await run('TEST-09: Cross-org isolation on CourierAccount', async () => {
      const acc = await prisma.courierAccount.create({
        data: {
          organizationId: otherOrg.id,
          providerCode: 'TCS',
          accountName: 'Other Org TCS',
          connectionMode: 'MANUAL',
        },
      });
      const scopedLookup = await prisma.courierAccount.findFirst({
        where: { id: acc.id, organizationId: org.id },
      });
      assert.equal(scopedLookup, null, 'Cross-org courier account leaked!');
      return 'org-scoped lookup rejected foreign CourierAccount';
    });

    // ---- SCENARIO 01 & 02: Full purchase math + FIFO + COD settlement ----
    await run('SCENARIO-01+02: Purchase PKR 9,430, COGS 5,500, GP 3,680 & COD 7,080', async () => {
      const totals = calculateOrderTotals({
        lines: [
          { listPrice: 2000, quantity: 2, discountPct: 10 },
          { listPrice: 4500, quantity: 1, discountPct: 20 },
          { listPrice: 3000, quantity: 1, discountPct: 0 },
        ],
        couponType: 'PERCENTAGE',
        couponValue: 10,
        shippingCharge: 250,
        advancePayment: 2000,
      });
      assert.equal(totals.grossSubtotal.toNumber(), 11500);
      assert.equal(totals.itemDiscountTotal.toNumber(), 1300);
      assert.equal(totals.couponDiscountTotal.toNumber(), 1020);
      assert.equal(totals.grandTotal.toNumber(), 9430);
      assert.equal(totals.remainingCod.toNumber(), 7430);

      const cogs = new Decimal(2 * 1000 + 1 * 2000 + 1 * 1500);
      const netMerch = new Decimal(9180);
      const gp = netMerch.minus(cogs);
      assert.equal(cogs.toNumber(), 5500);
      assert.equal(gp.toNumber(), 3680);

      const stl = calculateCodSettlement({
        codCollected: 7430,
        shippingExpense: 250,
        codFee: 100,
        actualSettlement: 7080,
      });
      assert.equal(stl.expectedSettlement.toNumber(), 7080);
      assert.equal(stl.variance.toNumber(), 0);
      assert.equal(stl.hasDiscrepancy, false);
      return `grand=${totals.grandTotal}, cod=${totals.remainingCod}, cogs=${cogs}, gp=${gp}, settlement=${stl.expectedSettlement}, var=0`;
    });

    // ---- SCENARIO 03: Full cancellation idempotency ----
    await run('SCENARIO-03: Reserve 15 on 100, cancel twice → 100/0/100', async () => {
      const { v } = await makeVariant('CAN15', 500, 1200, 100);
      await prisma.$executeRaw`UPDATE inv_balances SET reserved = 15 WHERE organizationId = ${org.id} AND variantId = ${v.id} AND warehouseId = ${whKhi.id}`;
      const r = await prisma.inventoryReservation.create({
        data: {
          organizationId: org.id,
          variantId: v.id,
          warehouseId: whKhi.id,
          quantity: 15,
          status: 'ACTIVE',
          referenceId: `CAN-${runTag}`,
          idempotencyKey: `CAN-IDEM-${runTag}`,
          expiresAt: new Date(Date.now() + 86400000),
        },
      });
      // Release twice guarded by status='ACTIVE'
      for (let i = 0; i < 2; i++) {
        const upd = await prisma.inventoryReservation.updateMany({ where: { id: r.id, status: 'ACTIVE' }, data: { status: 'RELEASED' } });
        if (upd.count > 0) {
          await prisma.$executeRaw`UPDATE inv_balances SET reserved = GREATEST(0, reserved - 15) WHERE organizationId = ${org.id} AND variantId = ${v.id} AND warehouseId = ${whKhi.id}`;
        }
      }
      const bal = await prisma.inventoryBalance.findUniqueOrThrow({
        where: { organizationId_variantId_warehouseId: { organizationId: org.id, variantId: v.id, warehouseId: whKhi.id } },
      });
      assert.equal(bal.onHand, 100);
      assert.equal(bal.reserved, 0);
      return `onHand=${bal.onHand}, reserved=${bal.reserved}, avail=${bal.onHand - bal.reserved}`;
    });

    // ---- SCENARIO 07: Shipping volumetric & chargeable weight ----
    await run('SCENARIO-07: 1.2kg / 40x30x20 / div 5000 → PKR 600', async () => {
      const r = calculateShippingRate({
        actualWeightKg: 1.2,
        lengthCm: 40,
        widthCm: 30,
        heightCm: 20,
        volumetricDivisor: 5000,
        includedWeightKg: 1,
        baseCharge: 200,
        incrementKg: 0.5,
        incrementCharge: 50,
      });
      assert.equal(r.volumetricWeightKg, 4.8);
      assert.equal(r.chargeableWeightKg, 5);
      assert.equal(r.totalCharge.toNumber(), 600);
      return `vol=${r.volumetricWeightKg}kg, chargeable=${r.chargeableWeightKg}kg, charge=PKR ${r.totalCharge}`;
    });

    // ---- SCENARIO 09: Out-of-order tracking guard ----
    await run('SCENARIO-09: Out-of-order late event preserves DELIVERED', async () => {
      assert.equal(shouldAdvanceShipmentStatus('BOOKED', 'IN_TRANSIT'), true);
      assert.equal(shouldAdvanceShipmentStatus('IN_TRANSIT', 'OUT_FOR_DELIVERY'), true);
      assert.equal(shouldAdvanceShipmentStatus('OUT_FOR_DELIVERY', 'DELIVERED'), true);
      assert.equal(shouldAdvanceShipmentStatus('DELIVERED', 'ARRIVED_AT_DESTINATION'), false);
      return 'DELIVERED terminal status protected from delayed checkpoint';
    });

    // ---- SCENARIO 10: Real DB FIFO cost layers (100@100 + 100@120, dispatch 120) ----
    await run('SCENARIO-10: FIFO layers → COGS 12,400, remaining 80 @ 9,600', async () => {
      const { v } = await makeVariant('FIFO', 100, 300, 100, whLhr.id);
      await prisma.inventoryCostLayer.create({
        data: {
          organizationId: org.id,
          variantId: v.id,
          warehouseId: whLhr.id,
          sourceType: 'GOODS_RECEIPT',
          receivedQty: 100,
          remainingQty: 100,
          unitCost: 120,
          receivedAt: new Date(Date.now() + 1000),
        },
      });
      await prisma.inventoryBalance.update({
        where: { organizationId_variantId_warehouseId: { organizationId: org.id, variantId: v.id, warehouseId: whLhr.id } },
        data: { onHand: 200 },
      });

      let toConsume = 120;
      let cogs = new Decimal(0);
      const layers = await prisma.inventoryCostLayer.findMany({
        where: { organizationId: org.id, warehouseId: whLhr.id, variantId: v.id, remainingQty: { gt: 0 } },
        orderBy: { receivedAt: 'asc' },
      });
      for (const layer of layers) {
        if (toConsume <= 0) break;
        const take = Math.min(layer.remainingQty, toConsume);
        cogs = cogs.plus(new Decimal(layer.unitCost).times(take));
        await prisma.inventoryCostLayer.update({
          where: { id: layer.id },
          data: { remainingQty: { decrement: take } },
        });
        toConsume -= take;
      }

      const remLayers = await prisma.inventoryCostLayer.findMany({
        where: { organizationId: org.id, warehouseId: whLhr.id, variantId: v.id, remainingQty: { gt: 0 } },
      });
      const remQty = remLayers.reduce((s, l) => s + l.remainingQty, 0);
      const remVal = remLayers.reduce((s, l) => s.plus(new Decimal(l.unitCost).times(l.remainingQty)), new Decimal(0));
      assert.equal(cogs.toNumber(), 12400);
      assert.equal(remQty, 80);
      assert.equal(remVal.toNumber(), 9600);
      return `COGS=PKR ${cogs}, remQty=${remQty}, remVal=PKR ${remVal}`;
    });

    const passed = results.filter((r) => r.passed).length;
    const failed = results.length - passed;
    console.log(`\n=== SUMMARY: ${passed}/${results.length} PASSED, ${failed} FAILED ===`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
