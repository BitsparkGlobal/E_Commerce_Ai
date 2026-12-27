# FORME — Phase 5 Order Management ↔ Inventory Integration Contracts

All Phase 5 (M07 Orders, Checkout, POS, Shipping) stock operations **MUST** consume the centralized Inventory Engine (`InventoryService` and `InventoryEnterpriseService`). Direct updates to `inv_balances` from outside `InventoryModule` are prohibited.

## Authoritative Stock Definitions

- `Available = OnHand - Reserved - Damaged - Quarantined - Blocked`
- `Sellable = max(0, Available - SafetyStock)`
- `Incoming` and `InTransit` are tracked separately from physical `OnHand` until receipt.

## Contract Endpoints & Operations

| Operation | Endpoint / Method | Idempotency | Transaction & Invariant |
|---|---|---|---|
| `getAvailability` | `GET /api/v1/admin/inventory` | Read-only | Returns live `onHand`, `reserved`, `damaged`, `quarantined`, `blocked`, `available`, `inTransit`. |
| `getSellableQuantity` | `GET /api/v1/admin/inventory/dashboard` | Read-only | Aggregates sellable stock per org/warehouse/SKU. |
| `reserveStock` | `POST /api/v1/admin/inventory/reservations` | Required (`idempotencyKey`) | Atomic conditional SQL `UPDATE` checking `available >= quantity`. Rolls back on insufficient stock (`409 Conflict`). |
| `releaseReservation` | `POST /api/v1/admin/inventory/reservations/:id/release` | Guarded by status | Transitions `ACTIVE → RELEASED` exactly once; decrements `reserved`. |
| `dispatchStock` | `POST /api/v1/admin/inventory/reservations/:id/dispatch` | Guarded by status | Transitions `ACTIVE → DISPATCHED` exactly once; decrements both `onHand` and `reserved`, writes `ORDER_DISPATCH` ledger row. |
| `receiveReturn` | `POST /api/v1/admin/inventory/returns/receive` | Optional key | Increments `onHand` and `quarantined` (keeps `available` unchanged until QA approves). |
| `inspectReturn / restockReturn` | `POST /api/v1/admin/inventory/returns/release` | Guarded | Moves approved units from `quarantined` to sellable `available`. |
| `getFulfillmentCost` | `GET /api/v1/admin/inventory/valuation` | Read-only | Decimal.js FIFO & MWA valuation + cost layers. |
| `getInventoryMovementHistory` | `GET /api/v1/admin/inventory/movements` | Read-only | Append-only immutable movement ledger. |
| `reconcileLedger` | `GET /api/v1/admin/inventory/reconciliation` | Read-only | Checks 5 invariants: `NEGATIVE_INVARIANT`, `LEDGER_ON_HAND`, `RESERVATION`, `IN_TRANSIT`, `COST_LAYER`. |

## Standard Error Codes
- `400 Bad Request` — Invalid quantity (`<= 0`), missing required fields, or self-transfer.
- `401 Unauthorized` — Missing/expired JWT session.
- `403 Forbidden` — Missing `ADMIN` role or cross-organization scope.
- `404 Not Found` — Variant, warehouse, reservation, or transfer not found.
- `409 Conflict` — Insufficient available stock, stale status transition, or duplicate completed operation.

## Domain Events Emitted (via `DashboardGateway` & `OutboxEvent`)
- `inventory.updated` (`event`: `inventory.opening.posted`, `inventory.transfer.created`, `inventory.transfer.dispatched`, `inventory.transfer.received`, `inventory.received`, `inventory.adjustment.approved`, `inventory.count.completed`, `warehouse.capacity.changed`).

## Concurrency & Retry Policy
- Conditional SQL guards prevent overselling under concurrent checkout without relying solely on Redis locks.
- Deadlock/serialization conflicts should be retried up to 3 times with exponential backoff using the same `idempotencyKey`.
