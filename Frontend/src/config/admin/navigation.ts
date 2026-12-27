import type { LucideIcon } from 'lucide-react';
import {
  Boxes,
  LayoutDashboard,
  Package,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Store,
  Truck,
  User,
  Users,
  Warehouse,
  HardDrive,
} from 'lucide-react';
import { ADMIN_PERMISSIONS, hasPermission, type AdminPermission } from './permissions';

export interface NavChildItem {
  id: string;
  label: string;
  href: string;
  requiredPermissions?: readonly AdminPermission[];
  keywords?: readonly string[];
}

export interface NavItem {
  id: string;
  /** Internal identifier kept strictly for permissions, analytics, and AURA tool mapping. Never rendered in UI. */
  moduleCode: string;
  label: string;
  href: string;
  icon: LucideIcon;
  section: 'overview' | 'catalog' | 'operations' | 'sales' | 'customers' | 'intelligence';
  requiredPermissions: readonly AdminPermission[];
  matchPrefixes?: readonly string[];
  keywords: readonly string[];
  children: readonly NavChildItem[];
}

export interface NavSection {
  key: NavItem['section'];
  label: string;
}

export const NAV_SECTIONS: readonly NavSection[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'catalog', label: 'Catalog' },
  { key: 'operations', label: 'Operations' },
  { key: 'sales', label: 'Sales' },
  { key: 'customers', label: 'Customers' },
  { key: 'intelligence', label: 'Intelligence' },
] as const;

/**
 * Single authoritative source of truth for the production FORME admin sidebar,
 * mobile drawer, collapsed flyouts, command palette search, and breadcrumbs.
 * Every href below maps to a verified, existing Next.js route in src/app/admin.
 */
export const ADMIN_NAVIGATION: readonly NavItem[] = [
  {
    id: 'dashboard',
    moduleCode: 'M01',
    label: 'Dashboard',
    href: '/admin/dashboard',
    icon: LayoutDashboard,
    section: 'overview',
    requiredPermissions: [ADMIN_PERMISSIONS.dashboardView],
    keywords: ['home', 'overview', 'kpi', 'revenue', 'sales', 'summary', 'metrics'],
    children: [],
  },
  {
    id: 'products',
    moduleCode: 'M02',
    label: 'Products',
    href: '/admin/products',
    icon: Package,
    section: 'catalog',
    requiredPermissions: [ADMIN_PERMISSIONS.productsView],
    matchPrefixes: ['/admin/products', '/admin/variants', '/admin/collections'],
    keywords: ['catalog', 'items', 'clothing', 'variants', 'colors', 'sizes', 'categories', 'collections'],
    children: [
      { id: 'products-all', label: 'All Products', href: '/admin/products', keywords: ['catalog', 'list'] },
      { id: 'products-create', label: 'Add Product', href: '/admin/products/create', keywords: ['new', 'create'] },
      { id: 'products-variants', label: 'Colors & Sizes', href: '/admin/variants', keywords: ['variants', 'sku', 'options'] },
      { id: 'products-collections', label: 'Categories & Collections', href: '/admin/collections', keywords: ['categories', 'taxonomy', 'tags'] },
    ],
  },
  {
    id: 'inventory',
    moduleCode: 'M05',
    label: 'Inventory',
    href: '/admin/inventory',
    icon: Boxes,
    section: 'operations',
    requiredPermissions: [ADMIN_PERMISSIONS.inventoryView],
    matchPrefixes: ['/admin/inventory'],
    keywords: ['stock', 'quantity', 'low stock', 'valuation', 'count', 'adjustments', 'replenishment'],
    children: [
      { id: 'inv-overview', label: 'Overview', href: '/admin/inventory' },
      { id: 'inv-stock', label: 'Stock Explorer', href: '/admin/inventory/stock', keywords: ['stock', 'on hand'] },
      { id: 'inv-movements', label: 'Stock Movements', href: '/admin/inventory/movements', keywords: ['ledger', 'history'] },
      { id: 'inv-reservations', label: 'Reservations', href: '/admin/inventory/reservations' },
      { id: 'inv-adjustments', label: 'Adjustments', href: '/admin/inventory/adjustments', keywords: ['damage', 'loss'] },
      { id: 'inv-counts', label: 'Stock Counts', href: '/admin/inventory/counts', keywords: ['audit', 'cycle'] },
      { id: 'inv-valuation', label: 'Valuation', href: '/admin/inventory/valuation', keywords: ['fifo', 'cost'] },
      { id: 'inv-replenishment', label: 'Replenishment', href: '/admin/inventory/replenishment', keywords: ['reorder', 'eoq'] },
      { id: 'inv-reconciliation', label: 'Reconciliation', href: '/admin/inventory/reconciliation' },
    ],
  },
  {
    id: 'warehouses',
    moduleCode: 'M06',
    label: 'Warehouses',
    href: '/admin/warehouses',
    icon: Warehouse,
    section: 'operations',
    requiredPermissions: [ADMIN_PERMISSIONS.warehousesView],
    matchPrefixes: ['/admin/warehouses', '/admin/inventory/receiving', '/admin/inventory/transfers'],
    keywords: ['storage', 'bins', 'barcode', 'scanner', 'labels', 'receiving', 'transfers', 'layout'],
    children: [
      { id: 'wh-all', label: 'All Warehouses', href: '/admin/warehouses' },
      { id: 'wh-receiving', label: 'Goods Receiving', href: '/admin/inventory/receiving', keywords: ['grn', 'inbound'] },
      { id: 'wh-transfers', label: 'Stock Transfers', href: '/admin/inventory/transfers' },
      { id: 'wh-scanner', label: 'Barcode Scanner', href: '/admin/warehouses/scanner', keywords: ['barcode', 'scan'] },
      { id: 'wh-labels', label: 'Label Designer', href: '/admin/warehouses/labels', keywords: ['thermal', 'print'] },
    ],
  },
  {
    id: 'orders',
    moduleCode: 'M07',
    label: 'Orders',
    href: '/admin/orders',
    icon: ShoppingCart,
    section: 'sales',
    requiredPermissions: [ADMIN_PERMISSIONS.ordersView],
    matchPrefixes: ['/admin/orders'],
    keywords: ['sales', 'checkout', 'pending', 'coupons', 'cod', 'fulfillment'],
    children: [
      { id: 'ord-overview', label: 'Overview', href: '/admin/orders' },
      { id: 'ord-all', label: 'All Orders', href: '/admin/orders/all' },
      { id: 'ord-new', label: 'Create Order', href: '/admin/orders/new', keywords: ['manual', 'new'] },
      { id: 'ord-coupons', label: 'Coupons', href: '/admin/orders/coupons', keywords: ['discount', 'promo'] },
    ],
  },
  {
    id: 'shipping',
    moduleCode: 'M08',
    label: 'Shipping',
    href: '/admin/shipping',
    icon: Truck,
    section: 'sales',
    requiredPermissions: [ADMIN_PERMISSIONS.shippingView],
    matchPrefixes: ['/admin/shipping'],
    keywords: ['courier', 'delivery', 'tcs', 'leopards', 'postex', 'cod', 'rates', 'riders', 'shipments'],
    children: [
      { id: 'ship-overview', label: 'Overview', href: '/admin/shipping' },
      { id: 'ship-list', label: 'Shipments', href: '/admin/shipping/shipments' },
      { id: 'ship-couriers', label: 'Couriers', href: '/admin/shipping/couriers' },
      { id: 'ship-rates', label: 'Shipping Rates', href: '/admin/shipping/rates' },
      { id: 'ship-cod', label: 'COD Settlements', href: '/admin/shipping/cod', keywords: ['cash on delivery'] },
      { id: 'ship-riders', label: 'Delivery Riders', href: '/admin/shipping/riders' },
    ],
  },
  {
    id: 'returns',
    moduleCode: 'M09',
    label: 'Returns',
    href: '/admin/returns',
    icon: RotateCcw,
    section: 'sales',
    requiredPermissions: [ADMIN_PERMISSIONS.returnsView],
    matchPrefixes: ['/admin/returns'],
    keywords: ['refund', 'exchange', 'rma', 'store credit', 'policy'],
    children: [
      { id: 'ret-overview', label: 'Overview', href: '/admin/returns' },
      { id: 'ret-all', label: 'Return Requests', href: '/admin/returns/all' },
      { id: 'ret-exchanges', label: 'Exchanges', href: '/admin/returns/exchanges' },
      { id: 'ret-refunds', label: 'Refunds', href: '/admin/returns/refunds', keywords: ['refund'] },
      { id: 'ret-credit', label: 'Store Credit', href: '/admin/returns/store-credit' },
      { id: 'ret-policies', label: 'Return Policies', href: '/admin/returns/policies' },
    ],
  },
  {
    id: 'customers',
    moduleCode: 'M10',
    label: 'Customers',
    href: '/admin/customers',
    icon: Users,
    section: 'customers',
    requiredPermissions: [ADMIN_PERMISSIONS.customersView],
    matchPrefixes: ['/admin/customers'],
    keywords: ['crm', 'clients', 'segments', 'rfm', 'cohorts', 'vip', 'buyers', 'import'],
    children: [
      { id: 'cust-overview', label: 'Overview', href: '/admin/customers' },
      { id: 'cust-all', label: 'All Customers', href: '/admin/customers/all' },
      { id: 'cust-new', label: 'Add Customer', href: '/admin/customers/new' },
      { id: 'cust-segments', label: 'Segments', href: '/admin/customers/segments' },
      { id: 'cust-rfm', label: 'RFM Analysis', href: '/admin/customers/rfm' },
      { id: 'cust-cohorts', label: 'Cohorts', href: '/admin/customers/cohorts' },
      { id: 'cust-automations', label: 'Automations', href: '/admin/customers/automations' },
      { id: 'cust-import', label: 'Import Customers', href: '/admin/customers/import' },
      { id: 'cust-dupes', label: 'Duplicate Review', href: '/admin/customers/duplicates' },
      { id: 'cust-recon', label: 'Reconciliation', href: '/admin/customers/reconciliation' },
    ],
  },
  {
    id: 'aura',
    moduleCode: 'M24',
    label: 'AURA',
    href: '/admin/aura',
    icon: Sparkles,
    section: 'intelligence',
    requiredPermissions: [ADMIN_PERMISSIONS.dashboardView],
    matchPrefixes: ['/admin/aura'],
    keywords: ['ai', 'assistant', 'aura', 'rag', 'knowledge', 'agents', 'voice', 'approvals'],
    children: [
      { id: 'aura-overview', label: 'Overview', href: '/admin/aura' },
      { id: 'aura-agents', label: 'AI Agents', href: '/admin/aura/agents' },
      { id: 'aura-knowledge', label: 'Knowledge Base', href: '/admin/aura/knowledge' },
      { id: 'aura-documents', label: 'Documents', href: '/admin/aura/documents' },
      { id: 'aura-memory', label: 'Memory', href: '/admin/aura/memory' },
      { id: 'aura-automations', label: 'Automations', href: '/admin/aura/automations' },
      { id: 'aura-approvals', label: 'Approvals', href: '/admin/aura/approvals' },
      { id: 'aura-activity', label: 'Activity', href: '/admin/aura/activity' },
      { id: 'aura-performance', label: 'Performance', href: '/admin/aura/performance' },
      { id: 'aura-settings', label: 'Settings', href: '/admin/aura/settings' },
    ],
  },
] as const;

export const SIDEBAR_FOOTER_LINKS = [
  { id: 'view-store', label: 'View Store', href: '/shop', icon: Store, external: false },
  { id: 'storage-settings', label: 'Storage', href: '/admin/settings/storage', icon: HardDrive, external: false },
  { id: 'security', label: 'Security', href: '/admin/security', icon: ShieldCheck, external: false },
  { id: 'profile', label: 'Profile', href: '/admin/profile', icon: User, external: false },
] as const;

export function getVisibleNavigation(permissions: readonly string[]): NavItem[] {
  return ADMIN_NAVIGATION.filter((item) =>
    hasPermission(permissions, item.requiredPermissions),
  ).map((item) => ({
    ...item,
    children: item.children.filter(
      (c) => !c.requiredPermissions || hasPermission(permissions, c.requiredPermissions),
    ),
  }));
}

export function findActiveNavigation(pathname: string): {
  item: NavItem | null;
  child: NavChildItem | null;
} {
  // Prefer exact child match first so shared cross-module routes resolve precisely
  for (const item of ADMIN_NAVIGATION) {
    const exactChild = item.children.find((c) => c.href === pathname);
    if (exactChild) return { item, child: exactChild };
  }
  // Then exact parent match
  for (const item of ADMIN_NAVIGATION) {
    if (item.href === pathname) return { item, child: null };
  }
  // Then prefix match for dynamic record pages (e.g., /admin/orders/[orderId])
  let bestItem: NavItem | null = null;
  let bestLen = 0;
  for (const item of ADMIN_NAVIGATION) {
    const prefixes = item.matchPrefixes ?? [item.href];
    for (const p of prefixes) {
      if (pathname.startsWith(`${p}/`) && p.length > bestLen) {
        bestItem = item;
        bestLen = p.length;
      }
    }
  }
  return { item: bestItem, child: null };
}
