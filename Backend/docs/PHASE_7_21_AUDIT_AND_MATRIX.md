# FORME — Phase 7.21 Final Audit & Gap Closure Matrix

**Date:** 2026-12-25  
**Scope:** M09 Returns, Refunds, Exchanges & Reverse Logistics  
**Protected Live Database:** `ecommerce_db` (20 products, 80 media, 80 variants, 4,300 onHand, 0 reserved, 80 FIFO layers, 0 orders, 0 shipments, 0 returns)

| Gap ID | Finding | Resolution in Phase 7.21 |
|---|---|---|
| G7-01 | `createReturn` checked `returnedQty` outside a locked transaction — concurrent requests could double-claim the same delivered unit | Hardened with `SELECT ... FROM ord_items WHERE id = ? FOR UPDATE` + active non-rejected claim sum inside `$transaction` |
| G7-02 | `createRefund` checked `refundRequest.aggregate` without locking the parent `ord_orders` row | Hardened with `SELECT id, paidAmount FROM ord_orders WHERE id = ? FOR UPDATE` inside `$transaction` |
| G7-03 | `receiveIntoQuarantine` relied on read-then-update status check | Hardened with atomic conditional `UPDATE ret_requests SET status = 'RECEIVED' WHERE id = ? AND status NOT IN (...)` |
| G7-04 | Missing customer/guest self-service return lookup & submission endpoints | Added `POST /returns/request/lookup`, `POST /returns/request`, `GET /returns/policy` (requires `orderNumber` + normalized `customerPhone`) |
| G7-05 | Missing PDF Credit Note generator | Added `GET /api/v1/admin/returns/:id/credit-note.pdf` via `PDFKit` |
| G7-06 | Missing `UNKNOWN` refund timeout reconciliation endpoints | Added `POST /admin/returns/refunds/:id/mark-unknown` & `POST /admin/returns/refunds/:id/reconcile` |
| G7-07 | Missing customer-facing `/returns/request` wizard & `/returns/policy` pages | Built both pages + wired Credit Note PDF & Inspect actions in `/admin/returns/all` |
| G7-08 | Missing Phase 8 CRM read-only customer summary endpoint | Added `GET /api/v1/admin/returns/customer-summary/:phone` |
