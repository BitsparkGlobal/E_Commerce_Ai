# FORME — Phase 6.21.1 Source Code Audit & Requirements Traceability Matrix

**Audit Date:** 2026-12-25  
**Scope:** Phase 5.1–5.21 (M07 Order Management, Cart, Checkout, Coupons) & Phase 6.1–6.20 (M08 Shipping & Multi-Courier Logistics)  
**Protected Live Database:** `ecommerce_db` (MySQL 8.4 — **READ-ONLY BASELINE: 20 products, 80 media assets, 80 variants, 4,300 onHand, 0 reserved, 80 FIFO cost layers, 0 orders, 0 shipments, 0 settlements**)

## 1. Critical Defects Discovered During Audit

| ID | File | Defect | Severity | Fix Status |
|---|---|---|---|---|
| AUD-01 | `Backend/src/modules/orders/services/storefront.service.ts` | `GET /cart` called `getOrCreateCart()`, creating DB rows on read-only lookups | High | Fixing in 6.21.4 |
| AUD-02 | `Backend/src/modules/orders/services/storefront.service.ts` | `confirmCheckout` omitted `unitCost` on `ord_items` and `estimatedCost` on `ord_orders`, causing COGS to report `0` on storefront orders | Critical | Fixing in 6.21.5 |
| AUD-03 | `Backend/src/modules/orders/services/storefront.service.ts` | `confirmCheckout` did not insert `ORDER_RESERVATION` rows into `inv_movements` | High | Fixing in 6.21.5 |
| AUD-04 | `Backend/src/modules/orders/services/storefront.service.ts` | `addToCart` enforced `<= 20` cap on `create` only, not on `update` increment | Medium | Fixing in 6.21.4 |
| AUD-05 | `Backend/src/modules/orders/services/orders.service.ts` & `storefront.service.ts` | Missing `variantId` sort before acquiring `inv_balances` row locks (potential MySQL deadlocks under concurrent multi-item checkout) | High | Fixing in 6.21.9 |
| AUD-06 | `Backend/src/modules/orders/services/orders.service.ts` & `storefront.service.ts` | `idempotencyKey` checked via `findUnique` pre-transaction only; concurrent identical requests race on `P2002` | Critical | Fixing in 6.21.5/22 |
| AUD-07 | `Backend/src/modules/orders/services/orders.service.ts` | `recordPayment` executed `create` and `update` outside a transaction | High | Fixing in 6.21.8 |
| AUD-08 | `Backend/src/modules/shipping/services/shipping.service.ts` | `upsertCourierAccount` updated by `where: { id }` without verifying `organizationId` (cross-org tenant isolation defect) | Critical | Fixing in 6.21.12 |
| AUD-09 | `Backend/src/modules/shipping/services/shipping.service.ts` | `ingestTrackingEvent` checked `findUnique(eventFingerprint)` before `create()`; concurrent identical events hit unhandled `P2002` | High | Fixing in 6.21.16 |
| AUD-10 | `Backend/src/modules/shipping/services/shipping.service.ts` | `bookShipment` lacked `P2002` catch for concurrent duplicate `idempotencyKey` | High | Fixing in 6.21.14 |
| AUD-11 | `Backend/src/modules/shipping/services/shipping.service.ts` | `recordSettlement` lacked duplicate `bankReference` / idempotency guard | High | Fixing in 6.21.18 |
| AUD-12 | `Backend/src/modules/orders` & `shipping` | Missing `ecommerce_test`, `ecommerce_e2e`, `ecommerce_benchmark` databases and automated `SELECT DATABASE()` safety guard | Critical | Provisioned in 6.21.2 |

## 2. Requirements Traceability Matrix (Core Capabilities)

| Req ID | Domain | Existing Implementation | Verification Requirement |
|---|---|---|---|
| M07-01 | Order Totals & Discounts | `order-algorithms.ts` (`calculateOrderTotals`, largest-remainder allocation) | Unit test + Scenario 01 (PKR 9,430) |
| M07-02 | Guest / Auth Cart | `/shop`, `/cart`, `CartContext.tsx`, `StorefrontService` | Read-only GET, capped add, checkout, empty-cart guard |
| M07-03 | Checkout & Stock Reserve | `StorefrontService.confirmCheckout`, `OrdersService.createOrder` | Conditional SQL guard, 50 concurrent → 10 ok / 40 conflict |
| M07-04 | Duplicate Checkout Guard | `organizationId_idempotencyKey` unique index + `P2002` handler | 20 concurrent identical → 1 order |
| M07-05 | Coupon Concurrency | Atomic `UPDATE ord_coupons SET usedCount = usedCount + 1 WHERE usedCount < usageLimit` | 20 concurrent, limit 5 → max 5 committed |
| M07-06 | Order Dispatch & FIFO | `OrdersService.dispatchOrder` + `inv_cost_layers` consumption | Scenario 01 & Scenario 10 (COGS 12,400 / remaining 9,600) |
| M07-07 | Order Cancellation | `OrdersService.cancelOrder` (idempotent repeat guard) | Scenario 03 (physical=100, reserved=0, available=100) |
| M07-08 | Order Editing (Delta) | `OrdersService.amendOrderItemQuantity` (new in 6.21.6) | Scenario 08 (5→8 reserves 3, 8→4 releases 4) |
| M07-09 | Payment Recording | `OrdersService.recordPayment` (transactional) | Scenario 01 (advance 2,000, COD 7,430) |
| M07-10 | Public Order Tracking | `GET /orders/track/:token` (redacts cost/risk/internal notes) | Security test + Scenario 01 |
| M07-11 | PDF Invoice | `GET /admin/orders/:id/invoice.pdf` (`PDFKit`) | Buffer validity test |
| M08-01 | 10-Provider Catalog | `PAKISTAN_COURIER_CATALOG` (`TCS`..`CUSTOM`) | Contract table (manual / awaiting live credentials) |
| M08-02 | Rate & Volumetric Engine | `calculateShippingRate` (`shipping-algorithms.ts`) | Scenario 07 (1.2kg / 40×30×20 / div 5000 → PKR 600) |
| M08-03 | Courier Selection MCDA | `rankCouriers` (Bayesian smoothing) | Unit test |
| M08-04 | Idempotent Booking | `ShippingService.bookShipment` (never deducts stock) | TEST 03 (20 concurrent → 1 booking) |
| M08-05 | Tracking Deduplication | `computeTrackingFingerprint` (SHA-256) + `shouldAdvanceShipmentStatus` | TEST 07 (50 concurrent → 1 event) + Scenario 09 |
| M08-06 | COD Reconciliation | `calculateCodSettlement` + duplicate `bankReference` guard | Scenario 02 (7,430 - 250 - 100 = 7,080, variance 0) |
| M08-07 | Internal Riders | `DeliveryRider` CRUD + Haversine helper | Admin UI + API test |
