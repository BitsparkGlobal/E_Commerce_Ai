# FORME — Phase 8 Customer Management (CRM) Integration Contracts

All Phase 8 CRM interfaces consume authoritative read-only data from **M07 Orders**, **M08 Shipping**, and **M09 Returns, Refunds & Exchanges**.

| Contract Method | Source Module | Authorization & Scope | Financial Definition |
|---|---|---|---|
| `getCustomerOrderHistory(customerPhone, orgId)` | M07 `ord_orders` | Org-scoped / customer ownership | Paginated orders with immutable grand totals & payment status |
| `getCustomerReturnHistory(customerPhone, orgId)` | M09 `ret_requests` | Org-scoped / customer ownership | RMA references, reasons, statuses, inspection outcomes |
| `getCustomerExchangeHistory(customerPhone, orgId)` | M09 `ret_exchanges` | Org-scoped / customer ownership | Size/color/product transitions & price differences |
| `getCustomerRefundHistory(customerPhone, orgId)` | M09 `ret_refunds` | Org-scoped / finance/owner | Processed vs. pending refunds (excludes sensitive bank fields) |
| `getCustomerStoreCreditBalance(customerPhone, orgId)` | M09 `ret_store_credit_accounts` | Org-scoped / owner | Live remaining store credit balance + append-only ledger |
| `getCustomerLifetimePurchaseValue(customerPhone, orgId)` | M07 `ord_orders` | Org-scoped | Sum of captured `paidAmount` on non-cancelled orders |
| `getCustomerNetPurchaseValue(customerPhone, orgId)` | M07/M09 | Org-scoped | `LifetimePurchaseValue - ProcessedCashRefunds` |
| `getCustomerReturnRate(customerPhone, orgId)` | M07/M09 | Org-scoped | `ReturnedUnits / DeliveredUnits * 100` |
| `getCustomerPreferredSizes(customerPhone, orgId)` | M07/M09 | Org-scoped | Mode of kept sizes (adjusted after size exchanges) |
| `getCustomerPurchasePreferences(customerPhone, orgId)` | M03/M07 | Org-scoped | Top categories, colors, price band |
| `getCustomerSupportReferences(customerPhone, orgId)` | M07/M09 | Org-scoped | Linked `FRM-ORD`, `FRM-RMA`, `FRM-EXC`, `FRM-REF` numbers |
| `getCustomerDeliveryHistory(customerPhone, orgId)` | M08 `shp_shipments` | Org-scoped | Delivered / failed / RTO counts & cities |
| `getCustomerOutstandingBalance(customerPhone, orgId)` | M07/M09 | Org-scoped | `SUM(grandTotal - paidAmount - refundedAmount)` on active orders |

## Standard Events Emitted
- `return.created`, `return.approved`, `return.rejected`, `return.received`, `return.inspected`
- `exchange.stock_reserved`
- `refund.succeeded`
