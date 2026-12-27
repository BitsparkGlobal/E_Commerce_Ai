import { Injectable } from '@nestjs/common';

export type AuraRiskLevel =
  | 'LEVEL_0'
  | 'LEVEL_1'
  | 'LEVEL_2'
  | 'LEVEL_3'
  | 'LEVEL_4'
  | 'LEVEL_5'
  | 'LEVEL_6';

export interface AuraToolDefinition {
  id: string;
  name: string;
  module: string;
  description: string;
  mode: 'READ' | 'NAVIGATE' | 'DRAFT' | 'WRITE';
  riskLevel: AuraRiskLevel;
  requiresApproval: boolean;
  requiredPermissions: string[];
  timeoutMs: number;
  idempotent: boolean;
}

const TOOL_CATALOG: AuraToolDefinition[] = [
  { id: 'get_business_summary', name: 'Get Business Summary', module: 'M01', description: 'Live KPI summary across products, inventory, orders, shipments, returns, and customers.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['dashboard.view'], timeoutMs: 5000, idempotent: true },
  { id: 'get_dashboard_metrics', name: 'Get Dashboard Metrics', module: 'M01', description: 'Authoritative revenue, gross margin, and fulfillment metrics.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['dashboard.view'], timeoutMs: 5000, idempotent: true },
  { id: 'search_products', name: 'Search Products', module: 'M02', description: 'Search catalog products by name, code, category, or status.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['catalog.read'], timeoutMs: 4000, idempotent: true },
  { id: 'get_product_details', name: 'Get Product Details', module: 'M02', description: 'Retrieve full product metadata, pricing, media count, and variants.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['catalog.read'], timeoutMs: 4000, idempotent: true },
  { id: 'prepare_product_draft', name: 'Prepare Product Draft', module: 'M02', description: 'Prepare a structured product draft with deterministic PKR discount math.', mode: 'DRAFT', riskLevel: 'LEVEL_3', requiresApproval: true, requiredPermissions: ['catalog.create'], timeoutMs: 5000, idempotent: true },
  { id: 'get_product_variants', name: 'Get Product Variants', module: 'M03', description: 'List color/size variants and unique SKUs for a product.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['catalog.read'], timeoutMs: 4000, idempotent: true },
  { id: 'get_inventory_balance', name: 'Get Inventory Balance', module: 'M05', description: 'Live physical, reserved, and available stock per warehouse.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['inventory.read'], timeoutMs: 4000, idempotent: true },
  { id: 'get_low_stock_products', name: 'Get Low Stock Products', module: 'M05', description: 'Identify variants below threshold or reorder point.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['inventory.read'], timeoutMs: 4000, idempotent: true },
  { id: 'forecast_inventory_demand', name: 'Forecast Inventory Demand', module: 'M05', description: 'Return demand forecast or honest INSUFFICIENT_DATA.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['inventory.read'], timeoutMs: 8000, idempotent: true },
  { id: 'calculate_reorder_quantity', name: 'Calculate Reorder Quantity', module: 'M05', description: 'Compute EOQ/safety stock reorder suggestions.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['inventory.read'], timeoutMs: 5000, idempotent: true },
  { id: 'get_warehouse_capacity', name: 'Get Warehouse Capacity', module: 'M06', description: 'Warehouse utilization and active zone/rack metrics.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['warehouse.read'], timeoutMs: 4000, idempotent: true },
  { id: 'get_picking_route', name: 'Get Picking Route', module: 'M06', description: 'Compute picking route visualization for warehouse designer.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['warehouse.read'], timeoutMs: 6000, idempotent: true },
  { id: 'prepare_stock_transfer', name: 'Prepare Stock Transfer', module: 'M06', description: 'Draft inter-warehouse transfer pending Level 5 approval.', mode: 'WRITE', riskLevel: 'LEVEL_5', requiresApproval: true, requiredPermissions: ['inventory.transfer'], timeoutMs: 6000, idempotent: true },
  { id: 'search_orders', name: 'Search Orders', module: 'M07', description: 'Filter orders by status, city, payment method, and PKR amount.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['orders.read'], timeoutMs: 4000, idempotent: true },
  { id: 'get_order_details', name: 'Get Order Details', module: 'M07', description: 'Retrieve order breakdown, payments, items, and fulfillment status.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['orders.read'], timeoutMs: 4000, idempotent: true },
  { id: 'prepare_manual_order', name: 'Prepare Manual Order', module: 'M07', description: 'Prepare draft manual order for review.', mode: 'DRAFT', riskLevel: 'LEVEL_3', requiresApproval: true, requiredPermissions: ['orders.create'], timeoutMs: 5000, idempotent: true },
  { id: 'compare_courier_rates', name: 'Compare Courier Rates', module: 'M08', description: 'Compare configured Pakistani couriers (TCS, Leopards, PostEx, M&P, Trax, BlueEX).', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['shipping.read'], timeoutMs: 5000, idempotent: true },
  { id: 'get_shipping_status', name: 'Get Shipping Status', module: 'M08', description: 'Fetch live shipment status and exceptions.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['shipping.read'], timeoutMs: 5000, idempotent: true },
  { id: 'get_cod_settlement', name: 'Get COD Settlement', module: 'M08', description: 'Audit courier COD collections and settlement discrepancies.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['shipping.read'], timeoutMs: 5000, idempotent: true },
  { id: 'get_return_eligibility', name: 'Get Return Eligibility', module: 'M09', description: 'Evaluate order return window and item eligibility.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['returns.read'], timeoutMs: 4000, idempotent: true },
  { id: 'calculate_refundable_amount', name: 'Calculate Refundable Amount', module: 'M09', description: 'Compute deterministic Decimal.js refund ceiling.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['returns.read'], timeoutMs: 4000, idempotent: true },
  { id: 'execute_refund_approval', name: 'Execute Approved Refund', module: 'M09', description: 'Issue refund after explicit Level 5 authorized approval.', mode: 'WRITE', riskLevel: 'LEVEL_5', requiresApproval: true, requiredPermissions: ['returns.refund'], timeoutMs: 8000, idempotent: true },
  { id: 'get_customer_360', name: 'Get Customer 360', module: 'M10', description: 'Unified customer profile, orders, returns, preferences, and store credit.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['customers.read'], timeoutMs: 5000, idempotent: true },
  { id: 'get_customer_segments', name: 'Get Customer Segments', module: 'M10', description: 'Inspect RFM and rule-based customer segments.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['customers.read'], timeoutMs: 5000, idempotent: true },
  { id: 'prepare_automation_workflow', name: 'Prepare Automation Workflow', module: 'M24', description: 'Generate validated @xyflow/react workflow draft from natural language.', mode: 'DRAFT', riskLevel: 'LEVEL_3', requiresApproval: true, requiredPermissions: ['customers.write'], timeoutMs: 5000, idempotent: true },
  { id: 'navigate_dashboard', name: 'Navigate Dashboard', module: 'M01', description: 'Emit typed UI navigation command.', mode: 'NAVIGATE', riskLevel: 'LEVEL_2', requiresApproval: false, requiredPermissions: [], timeoutMs: 1000, idempotent: true },
  { id: 'apply_table_filters', name: 'Apply Table Filters', module: 'M01', description: 'Apply typed filter/sort state to an explorer table.', mode: 'NAVIGATE', riskLevel: 'LEVEL_2', requiresApproval: false, requiredPermissions: [], timeoutMs: 1000, idempotent: true },
  { id: 'get_system_health', name: 'Get System Health', module: 'M24', description: 'Check MySQL, Redis, FastAPI AI service, and runtime availability.', mode: 'READ', riskLevel: 'LEVEL_1', requiresApproval: false, requiredPermissions: ['admin.system'], timeoutMs: 4000, idempotent: true },
];

@Injectable()
export class AuraToolRegistryService {
  private readonly tools = new Map<string, AuraToolDefinition>(
    TOOL_CATALOG.map((t) => [t.id, t]),
  );

  listAll(): AuraToolDefinition[] {
    return Array.from(this.tools.values());
  }

  get(id: string): AuraToolDefinition | undefined {
    return this.tools.get(id);
  }

  register(tool: AuraToolDefinition): AuraToolDefinition {
    this.tools.set(tool.id, tool);
    return tool;
  }
}
