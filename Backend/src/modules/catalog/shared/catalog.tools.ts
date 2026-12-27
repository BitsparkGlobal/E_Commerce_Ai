export interface CatalogToolDefinition {
  name: string;
  version: number;
  description: string;
  kind: 'READ' | 'WRITE';
  risk: 'LOW' | 'MEDIUM' | 'HIGH';
  requiresApproval: boolean;
  dryRunSupported: boolean;
  requiredPermissions: string[];
  endpoint: string;
}

export const CATALOG_AI_TOOLS: readonly CatalogToolDefinition[] = [
  { name: 'catalog.search_products', version: 1, description: 'Hybrid search products by name, SKU, barcode, or attributes', kind: 'READ', risk: 'LOW', requiresApproval: false, dryRunSupported: false, requiredPermissions: ['products.view'], endpoint: 'GET /api/v1/admin/products' },
  { name: 'catalog.get_product', version: 1, description: 'Retrieve full product detail with variants, pricing, and completeness', kind: 'READ', risk: 'LOW', requiresApproval: false, dryRunSupported: false, requiredPermissions: ['products.view'], endpoint: 'GET /api/v1/admin/products/:id' },
  { name: 'catalog.create_draft', version: 1, description: 'Create an incomplete product draft from template or parameters', kind: 'WRITE', risk: 'LOW', requiresApproval: false, dryRunSupported: true, requiredPermissions: ['products.create'], endpoint: 'POST /api/v1/admin/products' },
  { name: 'catalog.update_draft', version: 1, description: 'Update draft fields with optimistic concurrency version check', kind: 'WRITE', risk: 'LOW', requiresApproval: false, dryRunSupported: true, requiredPermissions: ['products.edit'], endpoint: 'PATCH /api/v1/admin/products/:id' },
  { name: 'catalog.duplicate_product', version: 1, description: 'Duplicate a product as a fresh draft', kind: 'WRITE', risk: 'LOW', requiresApproval: false, dryRunSupported: false, requiredPermissions: ['products.create'], endpoint: 'POST /api/v1/admin/products/:id/duplicate' },
  { name: 'catalog.validate_product', version: 1, description: 'Run publication validation pipeline and completeness score', kind: 'READ', risk: 'LOW', requiresApproval: false, dryRunSupported: false, requiredPermissions: ['products.view'], endpoint: 'POST /api/v1/admin/products/:id/validate' },
  { name: 'catalog.preview_variants', version: 1, description: 'Preview constraint-based Cartesian variant combinations', kind: 'READ', risk: 'LOW', requiresApproval: false, dryRunSupported: true, requiredPermissions: ['variants.view'], endpoint: 'POST /api/v1/admin/products/:id/variants/preview' },
  { name: 'catalog.generate_variants', version: 1, description: 'Generate variants preserving existing IDs and SKUs', kind: 'WRITE', risk: 'MEDIUM', requiresApproval: false, dryRunSupported: true, requiredPermissions: ['variants.generate'], endpoint: 'POST /api/v1/admin/products/:id/variants/generate' },
  { name: 'catalog.calculate_price', version: 1, description: 'Calculate gross profit, margin, markup, and target selling price', kind: 'READ', risk: 'LOW', requiresApproval: false, dryRunSupported: true, requiredPermissions: ['pricing.manage'], endpoint: 'POST /api/v1/admin/catalog/pricing/calculate' },
  { name: 'catalog.assign_category', version: 1, description: 'Assign product to category hierarchy node', kind: 'WRITE', risk: 'LOW', requiresApproval: false, dryRunSupported: true, requiredPermissions: ['categories.manage'], endpoint: 'PATCH /api/v1/admin/products/:id' },
  { name: 'catalog.create_collection', version: 1, description: 'Create manual or smart rule-based collection', kind: 'WRITE', risk: 'MEDIUM', requiresApproval: false, dryRunSupported: true, requiredPermissions: ['collections.manage'], endpoint: 'POST /api/v1/admin/catalog/collections' },
  { name: 'catalog.evaluate_collection', version: 1, description: 'Preview or rebuild smart collection membership from AST', kind: 'WRITE', risk: 'LOW', requiresApproval: false, dryRunSupported: true, requiredPermissions: ['collections.manage'], endpoint: 'POST /api/v1/admin/catalog/collections/:id/evaluate' },
  { name: 'catalog.generate_sku', version: 1, description: 'Allocate transaction-safe deterministic SKU', kind: 'WRITE', risk: 'LOW', requiresApproval: false, dryRunSupported: true, requiredPermissions: ['variants.manage'], endpoint: 'POST /api/v1/admin/catalog/sku/generate' },
  { name: 'catalog.request_approval', version: 1, description: 'Submit draft product for review', kind: 'WRITE', risk: 'MEDIUM', requiresApproval: false, dryRunSupported: false, requiredPermissions: ['products.edit'], endpoint: 'POST /api/v1/admin/products/:id/submit' },
  { name: 'catalog.publish_product', version: 1, description: 'Publish approved product after validation (approval required)', kind: 'WRITE', risk: 'HIGH', requiresApproval: true, dryRunSupported: true, requiredPermissions: ['products.publish'], endpoint: 'POST /api/v1/admin/products/:id/publish' },
  { name: 'catalog.archive_product', version: 1, description: 'Archive product removing storefront visibility (approval required)', kind: 'WRITE', risk: 'HIGH', requiresApproval: true, dryRunSupported: true, requiredPermissions: ['products.archive'], endpoint: 'POST /api/v1/admin/products/:id/archive' },
  { name: 'catalog.get_product_history', version: 1, description: 'Retrieve lifecycle transitions and revision history', kind: 'READ', risk: 'LOW', requiresApproval: false, dryRunSupported: false, requiredPermissions: ['products.view'], endpoint: 'GET /api/v1/admin/products/:id/history' },
  { name: 'catalog.get_catalog_health', version: 1, description: 'Scan catalog for missing media, prices, SKUs, and SEO', kind: 'READ', risk: 'LOW', requiresApproval: false, dryRunSupported: false, requiredPermissions: ['products.view'], endpoint: 'GET /api/v1/admin/catalog/health' },
  { name: 'catalog.check_duplicates', version: 1, description: 'Detect duplicate product candidates via trigram similarity', kind: 'READ', risk: 'LOW', requiresApproval: false, dryRunSupported: false, requiredPermissions: ['products.view'], endpoint: 'POST /api/v1/admin/catalog/health/duplicates' },
  { name: 'catalog.convert_measurements', version: 1, description: 'Convert garment/body measurements between inches and cm', kind: 'READ', risk: 'LOW', requiresApproval: false, dryRunSupported: true, requiredPermissions: ['products.view'], endpoint: 'POST /api/v1/admin/catalog/pricing/calculate' },
] as const;
