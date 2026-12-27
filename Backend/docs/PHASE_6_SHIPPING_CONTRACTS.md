# FORME — Phase 6 Shipping & Logistics Integration Contracts

All M08 Shipping operations integrate with M05 Inventory and M07 Orders under the following invariants:

## Invariants
- Courier booking **must NOT** deduct physical inventory.
- Shipping label printing **must NOT** deduct physical inventory.
- Confirmed physical dispatch deducts `onHand` and `reserved` **exactly once**.
- Delivery confirmation **must NOT** deduct stock again or auto-settle COD.
- Failed delivery and RTO initiation **must NOT** automatically restore warehouse stock.
- Physical return receipt increases `onHand` and `quarantined` (unavailable until QA inspection approves).
- Multiple shipments per order preserve original order totals and COD ceilings.

## Typed Endpoints
- `GET /api/v1/admin/shipping/dashboard` — Live KPIs & charts.
- `GET /api/v1/admin/shipping/providers` — Pakistani multi-courier catalog (`TCS`, `LEOPARDS`, `POSTEX`, `MNP`, `TRAX`, `BLUEEX`, `CALL_COURIER`, `PAKISTAN_POST`, `INTERNAL_RIDER`, `CUSTOM`).
- `GET / POST /api/v1/admin/shipping/couriers` — Credential-masked account configuration (`MANUAL | SANDBOX | TEST_ADAPTER | LIVE`).
- `GET / POST /api/v1/admin/shipping/rates` — Negotiated slab rate cards.
- `POST /api/v1/admin/shipping/quotes` — Volumetric weight & weighted MCDA courier recommendation.
- `GET / POST /api/v1/admin/shipping/shipments` — Idempotent shipment booking (`FRM-SHP-2026-000001`).
- `POST /api/v1/admin/shipping/shipments/:id/tracking` — SHA-256 deduplicated & out-of-order guarded tracking ingestion.
- `GET / POST /api/v1/admin/shipping/settlements` — COD remittance & variance reconciliation.
- `GET / POST /api/v1/admin/shipping/riders` — Internal delivery fleet management.
