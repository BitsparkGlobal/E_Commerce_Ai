import {
  BarChart3,
  Boxes,
  FileSpreadsheet,
  Megaphone,
  PackagePlus,
  ShoppingBag,
  Tag,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import { ADMIN_PERMISSIONS, type AdminPermission } from './permissions';

export interface QuickActionDefinition {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  href: string;
  shortcut?: string;
  requiredPermissions: readonly AdminPermission[];
  available: boolean;
  unavailableReason?: string;
}

export const ADMIN_QUICK_ACTIONS: readonly QuickActionDefinition[] = [
  {
    id: 'add-product',
    label: 'Add product',
    description: 'Create a new garment listing in the catalog',
    icon: PackagePlus,
    href: '/admin/products/create',
    shortcut: 'P',
    requiredPermissions: [ADMIN_PERMISSIONS.productsCreate],
    available: true,
  },
  {
    id: 'create-order',
    label: 'Create order',
    description: 'Draft a manual customer or wholesale order',
    icon: ShoppingBag,
    href: '/admin/orders/new',
    shortcut: 'O',
    requiredPermissions: [ADMIN_PERMISSIONS.ordersCreate],
    available: true,
  },
  {
    id: 'add-customer',
    label: 'Add customer',
    description: 'Register a new customer profile',
    icon: UserPlus,
    href: '/admin/customers/new',
    requiredPermissions: [ADMIN_PERMISSIONS.customersCreate],
    available: true,
  },
  {
    id: 'create-discount',
    label: 'Create discount',
    description: 'Set up a coupon code or seasonal offer',
    icon: Tag,
    href: '/admin/promotions/coupons',
    requiredPermissions: [ADMIN_PERMISSIONS.promotionsView],
    available: false,
    unavailableReason: 'Available in Promotions module phase',
  },
  {
    id: 'add-inventory',
    label: 'Adjust inventory',
    description: 'Record a stock adjustment or receiving note',
    icon: Boxes,
    href: '/admin/inventory/adjustments',
    requiredPermissions: [ADMIN_PERMISSIONS.inventoryAdjust],
    available: false,
    unavailableReason: 'Available in Inventory module phase',
  },
  {
    id: 'create-po',
    label: 'Create purchase order',
    description: 'Issue a PO to a supplier or mill',
    icon: FileSpreadsheet,
    href: '/admin/purchases/orders',
    requiredPermissions: [ADMIN_PERMISSIONS.purchasesView],
    available: false,
    unavailableReason: 'Available in Supply Chain phase',
  },
  {
    id: 'create-campaign',
    label: 'Create campaign',
    description: 'Launch an email, SMS, or WhatsApp campaign',
    icon: Megaphone,
    href: '/admin/marketing/campaigns',
    requiredPermissions: [ADMIN_PERMISSIONS.marketingView],
    available: false,
    unavailableReason: 'Available in Marketing Automation phase',
  },
  {
    id: 'generate-report',
    label: 'Generate report',
    description: 'Open custom analytics & reporting builder',
    icon: BarChart3,
    href: '/admin/analytics/custom',
    requiredPermissions: [ADMIN_PERMISSIONS.analyticsView],
    available: false,
    unavailableReason: 'Available in Analytics phase',
  },
] as const;

export const ADMIN_SHORTCUTS = [
  { keys: ['Ctrl', 'K'], macKeys: ['⌘', 'K'], description: 'Open global search & command palette' },
  { keys: ['Ctrl', 'B'], macKeys: ['⌘', 'B'], description: 'Cycle sidebar mode (Hidden / Compact / Expanded)' },
  { keys: ['Esc'], macKeys: ['Esc'], description: 'Close active overlay, drawer, or search' },
] as const;

export const NAVBAR_PRIMARY_MODULE_IDS = ['M01', 'M07', 'M02', 'M10', 'M24'] as const;
