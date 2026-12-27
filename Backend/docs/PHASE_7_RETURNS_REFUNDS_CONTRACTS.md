# FORME — Phase 7 Returns, Refunds & Exchanges Integration Contracts

All Phase 7 workflows integrate with **M05 Inventory**, **M07 Orders**, and **M08 Shipping** through the following typed contracts.

## Authoritative Quantity & Financial Rules

- `ReturnableQuantity = DeliveredQuantity - PreviouslyReturnedQuantity - PendingReturnQuantity`
- `RefundableAmount` must never exceed `NetCapturedCustomerPayment - PreviouslyRefundedAmount`.
- Return initiation **MUST NOT** restore physical or available inventory.
- Physical warehouse receipt increments `onHand` and `quarantined` (keeps `available` unchanged until QA approves).
- QA approval moves eligible units from `quarantined` → sellable `available` using original cost references.
- QA rejection moves damaged units from `quarantined` → `damaged`.

## Typed Integration Contracts

| Contract Method | Source Module | Transaction Boundary | Idempotency | Inventory / Financial Effect |
|---|---|---|---|---|
| `getReturnEligibleItems(orderId)` | M07 Orders | Read-only | N/A | Lists delivered items with remaining returnable qty |
| `getDeliveredQuantities(orderId)` | M07/M08 | Read-only | N/A | Confirmed delivered qty per `orderItemId` |
| `getPreviouslyReturnedQuantities(orderId)` | M07/Phase 7 | Read-only | N/A | Sum of approved + pending returned qty |
| `calculateReturnableQuantity(item)` | M07 Domain | Pure | N/A | `max(0, delivered - returned - pending)` |
| `getOriginalDiscountAllocation(orderId)` | M07 Orders | Read-only | N/A | Immutable largest-remainder allocated discount per line |
| `getOriginalPaymentAllocation(orderId)` | M07 Payments | Read-only | N/A | Captured payments split by method (`ADVANCE`, `COD`, `BANK_TRANSFER`) |
| `getOriginalFulfillmentCost(orderItemId)` | M05 Valuation | Read-only | N/A | Exact FIFO `unitCost` snapshot from `inv_movements` (`ORDER_DISPATCH`) |
| `calculateRefundableAmount(input)` | M07 Domain | Pure (`Decimal.js`) | N/A | Proportional net merchandise minus restocking fee, capped at net paid |
| `validateReturnWindow(deliveredAt, days)` | M07 Policy | Pure | N/A | Checks configurable return window (default 14 days) |
| `createReturnReference(orgId, year)` | M07 Sequence | DB tx | `idempotencyKey` | Atomic `FRM-RET-YYYY-XXXXXX` |
| `registerReverseShipment(returnId, courier)` | M08 Shipping | DB tx | `idempotencyKey` | Creates reverse consignment; **zero stock change** |
| `receiveReturnedStock(payload)` | M05 Inventory | DB tx | `idempotencyKey` | `onHand += qty`, `quarantined += qty`, `available` unchanged |
| `inspectReturnedStock(receiptId, result)` | M05 Inventory | DB tx | Status guard | Records pass/damaged/missing counts |
| `restockApprovedUnits(receiptId, qty)` | M05 Inventory | DB tx | Status guard | `quarantined -= qty` (available increases) + ledger row |
| `markDamagedReturnedUnits(receiptId, qty)` | M05 Inventory | DB tx | Status guard | `quarantined -= qty`, `damaged += qty` + ledger row |
| `createRefundLiability(returnId, amount)` | M07 Payments | DB tx | `idempotencyKey` | Creates immutable refund liability (separate from order total) |
| `reconcileReturnFinancialImpact(returnId)` | M07/M17 | Read-only | N/A | Verifies `refunded + pendingRefund <= netCaptured` |

## Standard Error Codes
- `400 Bad Request` — Invalid quantity, expired return window, or malformed payload.
- `403 Forbidden` — Cross-organization or missing role scope.
- `404 Not Found` — Order, shipment, item, or receipt not found.
- `409 Conflict` — Return quantity exceeds delivered balance, duplicate receipt, or refund exceeds captured payment.
