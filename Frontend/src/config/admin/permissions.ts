export const ADMIN_PERMISSIONS = {
  // Overview
  dashboardView: 'dashboard.view',
  // Catalog
  productsView: 'products.view',
  productsCreate: 'products.create',
  productsUpdate: 'products.update',
  productsDelete: 'products.delete',
  productsPublish: 'products.publish',
  productsViewCost: 'products.view_cost',
  variantsView: 'variants.view',
  collectionsView: 'collections.view',
  // Inventory
  inventoryView: 'inventory.view',
  inventoryAdjust: 'inventory.adjust',
  inventoryTransfer: 'inventory.transfer',
  warehousesView: 'warehouses.view',
  // Sales & Fulfillment
  ordersView: 'orders.view',
  ordersCreate: 'orders.create',
  ordersUpdate: 'orders.update',
  ordersCancel: 'orders.cancel',
  shippingView: 'shipping.view',
  returnsView: 'returns.view',
  // Customers
  customersView: 'customers.view',
  customersCreate: 'customers.create',
  reviewsView: 'reviews.view',
  loyaltyView: 'loyalty.view',
  supportView: 'support.view',
  // Supply Chain
  suppliersView: 'suppliers.view',
  purchasesView: 'purchases.view',
  manufacturingView: 'manufacturing.view',
  // Marketing & Growth
  pricingView: 'pricing.view',
  promotionsView: 'promotions.view',
  marketingView: 'marketing.view',
  // Finance
  financeView: 'finance.view',
  financeViewProfit: 'finance.view_profit',
  financeApprove: 'finance.approve',
  paymentsView: 'payments.view',
  // Channels
  websiteView: 'website.view',
  posView: 'pos.view',
  // Intelligence
  analyticsView: 'analytics.view',
  aiExecute: 'ai.execute',
  // Administration
  employeesManage: 'employees.manage',
  notificationsView: 'notifications.view',
  integrationsManage: 'integrations.manage',
  securityView: 'security.view',
  settingsManage: 'settings.manage',
} as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[keyof typeof ADMIN_PERMISSIONS];

export function hasPermission(
  userPermissions: readonly string[],
  required?: readonly string[],
): boolean {
  if (!required || required.length === 0) return true;
  if (userPermissions.includes('platform:manage:all')) return true;
  return required.every((perm) => userPermissions.includes(perm));
}
