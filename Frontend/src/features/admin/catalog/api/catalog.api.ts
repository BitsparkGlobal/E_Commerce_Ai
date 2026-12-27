import { apiClient } from '@/services/api-client';

function unwrap<T>(payload: unknown): T {
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

export interface CatalogStats {
  totalProducts: number;
  publishedProducts: number;
  draftProducts: number;
  archivedProducts: number;
  totalVariants: number;
  categoriesCount: number;
  collectionsCount: number;
}

export interface CatalogProductRow {
  id: string;
  productCode: string;
  name: string;
  slug: string;
  productType: string;
  status: string;
  costPrice: number;
  sellingPrice: number;
  compareAtPrice: number | null;
  currency: string;
  marginPercent: number | null;
  markupPercent: number | null;
  completenessScore: number;
  variantCount: number;
  mediaCount: number;
  thumbnailUrl?: string | null;
  primaryImageUrl?: string | null;
  version: number;
  primaryCategory?: { id: string; name: string; slug: string } | null;
  brand?: { id: string; name: string } | null;
  updatedAt: string;
}

export interface CatalogCategory {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  code: string | null;
  description: string | null;
  parent?: { id: string; name: string } | null;
  _count?: { primaryProducts: number; children: number };
}

export interface CatalogCollection {
  id: string;
  name: string;
  slug: string;
  type: string;
  description: string | null;
  ruleAst: Record<string, unknown> | null;
  isActive: boolean;
  _count?: { products: number };
}

export interface CatalogVariantRow {
  id: string;
  productId: string;
  title: string;
  sku: string;
  barcode: string | null;
  costPrice: number | string | null;
  sellingPrice: number | string | null;
  isActive: boolean;
  isExcluded: boolean;
  product?: { id: string; name: string; productCode: string };
}

export interface CatalogColor {
  id: string;
  name: string;
  code: string;
  family: string;
  hex: string;
}

export interface CatalogSize {
  id: string;
  label: string;
  code: string;
  sizeGroup: string;
  position: number;
}

export interface CatalogFabric {
  id: string;
  name: string;
  code: string;
  composition: Array<{ material: string; percent: number }>;
  gsm: number | null;
  season: string | null;
  weave: string | null;
}

export interface CatalogAiTool {
  name: string;
  version: number;
  description: string;
  kind: 'READ' | 'WRITE';
  risk: 'LOW' | 'MEDIUM' | 'HIGH';
  requiresApproval: boolean;
  endpoint: string;
}

export const catalogKeys = {
  all: ['admin', 'catalog'] as const,
  stats: () => ['admin', 'catalog', 'stats'] as const,
  products: (params?: Record<string, unknown>) => ['admin', 'catalog', 'products', params ?? {}] as const,
  product: (id: string) => ['admin', 'catalog', 'product', id] as const,
  variants: (productId?: string) => ['admin', 'catalog', 'variants', productId ?? 'all'] as const,
  categories: () => ['admin', 'catalog', 'categories'] as const,
  collections: () => ['admin', 'catalog', 'collections'] as const,
  colors: () => ['admin', 'catalog', 'colors'] as const,
  sizes: () => ['admin', 'catalog', 'sizes'] as const,
  fabrics: () => ['admin', 'catalog', 'fabrics'] as const,
  health: () => ['admin', 'catalog', 'health'] as const,
  tools: () => ['admin', 'catalog', 'tools'] as const,
};

export const catalogApi = {
  getStats: async () => unwrap<CatalogStats>((await apiClient.get('/admin/catalog/stats')).data),

  listProducts: async (params?: { search?: string; status?: string; page?: number; limit?: number }) =>
    unwrap<{ items: CatalogProductRow[]; meta: { total: number; page: number; limit: number; totalPages: number } }>(
      (await apiClient.get('/admin/products', { params })).data,
    ),

  createProduct: async (payload: Record<string, unknown>) =>
    unwrap<CatalogProductRow>((await apiClient.post('/admin/products', payload)).data),

  duplicateProduct: async (id: string) =>
    unwrap<CatalogProductRow>((await apiClient.post(`/admin/products/${id}/duplicate`, {})).data),

  transitionProduct: async (
    id: string,
    action: 'submit' | 'approve' | 'reject' | 'publish' | 'archive' | 'restore',
    reason?: string,
  ) => unwrap((await apiClient.post(`/admin/products/${id}/${action}`, { reason })).data),

  deleteProduct: async (id: string) => unwrap((await apiClient.delete(`/admin/products/${id}`)).data),

  previewVariants: async (productId: string, payload: Record<string, unknown>) =>
    unwrap<{ totalProjected: number; activeCount: number; combinations: Array<{ title: string; isExcluded: boolean }> }>(
      (await apiClient.post(`/admin/products/${productId}/variants/preview`, payload)).data,
    ),

  generateVariants: async (productId: string, payload: Record<string, unknown>) =>
    unwrap((await apiClient.post(`/admin/products/${productId}/variants/generate`, payload)).data),

  listVariants: async () =>
    unwrap<CatalogVariantRow[]>((await apiClient.get('/admin/variants')).data),

  listCategories: async () =>
    unwrap<CatalogCategory[]>((await apiClient.get('/admin/catalog/categories')).data),

  createCategory: async (payload: { name: string; parentId?: string | null; code?: string; description?: string }) =>
    unwrap<CatalogCategory>((await apiClient.post('/admin/catalog/categories', payload)).data),

  listCollections: async () =>
    unwrap<CatalogCollection[]>((await apiClient.get('/admin/catalog/collections')).data),

  createCollection: async (payload: { name: string; type?: string; description?: string; ruleAst?: Record<string, unknown> }) =>
    unwrap<CatalogCollection>((await apiClient.post('/admin/catalog/collections', payload)).data),

  evaluateCollection: async (id: string, commit = false) =>
    unwrap<{ matchedCount: number; matchedProducts: Array<{ id: string; name: string; sellingPrice: number }> }>(
      (await apiClient.post(`/admin/catalog/collections/${id}/evaluate?commit=${commit}`, {})).data,
    ),

  listColors: async () => unwrap<CatalogColor[]>((await apiClient.get('/admin/catalog/colors')).data),
  createColor: async (payload: { name: string; code: string; family: string; hex: string }) =>
    unwrap((await apiClient.post('/admin/catalog/colors', payload)).data),

  listSizes: async () => unwrap<CatalogSize[]>((await apiClient.get('/admin/catalog/sizes')).data),
  createSize: async (payload: { label: string; code: string; sizeGroup?: string; position?: number }) =>
    unwrap((await apiClient.post('/admin/catalog/sizes', payload)).data),

  listFabrics: async () => unwrap<CatalogFabric[]>((await apiClient.get('/admin/catalog/fabrics')).data),
  createFabric: async (payload: { name: string; code: string; composition: Array<{ material: string; percent: number }>; gsm?: number; season?: string }) =>
    unwrap((await apiClient.post('/admin/catalog/fabrics', payload)).data),

  calculatePricing: async (payload: { costPrice: number; sellingPrice?: number; targetMarginPercent?: number; targetMarkupPercent?: number }) =>
    unwrap<{ costPrice: number; sellingPrice: number; grossProfit: number; grossMarginPercent: number | null; markupPercent: number | null }>(
      (await apiClient.post('/admin/catalog/pricing/calculate', payload)).data,
    ),

  validateBarcode: async (code: string) =>
    unwrap<{ code: string; isValidEan13: boolean; isValidUpca: boolean }>(
      (await apiClient.post('/admin/catalog/barcodes/validate', { code })).data,
    ),

  getHealth: async () =>
    unwrap<{ totalProductsScanned: number; errorCount: number; warningCount: number; issues: Array<{ productId: string; name: string; severity: string; issue: string }> }>(
      (await apiClient.get('/admin/catalog/health')).data,
    ),

  getAiTools: async () =>
    unwrap<{ tools: CatalogAiTool[]; count: number }>((await apiClient.get('/admin/catalog/tools')).data),

  getProduct: async (id: string) =>
    unwrap<Record<string, unknown>>((await apiClient.get(`/admin/products/${id}`)).data),

  updateProduct: async (id: string, payload: Record<string, unknown>) =>
    unwrap<CatalogProductRow>((await apiClient.patch(`/admin/products/${id}`, payload)).data),

  listBrands: async () =>
    unwrap<Array<{ id: string; name: string; slug: string; logoUrl: string | null }>>(
      (await apiClient.get('/admin/catalog/brands')).data,
    ),

  createBrand: async (payload: { name: string; description?: string }) =>
    unwrap<{ id: string; name: string; slug: string }>(
      (await apiClient.post('/admin/catalog/brands', payload)).data,
    ),

  listTags: async () =>
    unwrap<Array<{ id: string; name: string; slug: string }>>(
      (await apiClient.get('/admin/catalog/tags')).data,
    ),

  createTag: async (payload: { name: string }) =>
    unwrap<{ id: string; name: string; slug: string }>(
      (await apiClient.post('/admin/catalog/tags', payload)).data,
    ),

  getProductFormSchema: async (categoryId?: string) =>
    unwrap<{
      schemaVersion: number;
      category: { id: string; name: string; slug: string; path: string[] } | null;
      template: {
        templateKey: string;
        label: string;
        description: string;
        sizeGroup: 'ALPHA' | 'NUMERIC' | 'SHOES' | 'OTHER' | 'NONE';
        showPieceEditor: boolean;
        showFabricComposition: boolean;
        showClothingSizes: boolean;
        fields: Array<{
          key: string;
          label: string;
          fieldType: 'select' | 'multi_select' | 'number' | 'text' | 'toggle' | 'dimension';
          required?: boolean;
          unit?: string;
          placeholder?: string;
          options?: string[];
          showWhen?: { field: string; equals: string | string[] };
        }>;
      };
      allTemplates: string[];
    }>((await apiClient.get('/admin/catalog/product-form-schema', { params: { categoryId } })).data),
};
