import { apiClient } from '@/services/api-client';

function unwrap<T>(p: unknown): T {
  return p && typeof p === 'object' && 'data' in p ? (p as { data: T }).data : (p as T);
}

export const invKeys = {
  all: ['admin', 'inventory'] as const,
  dashboard: () => ['admin', 'inventory', 'dashboard'] as const,
  warehouses: () => ['admin', 'warehouses'] as const,
  locations: (whId: string) => ['admin', 'warehouses', whId, 'locations'] as const,
  transfers: () => ['admin', 'inventory', 'transfers'] as const,
  receiving: () => ['admin', 'inventory', 'receiving'] as const,
  adjustments: () => ['admin', 'inventory', 'adjustment-requests'] as const,
  counts: () => ['admin', 'inventory', 'counts'] as const,
  valuation: () => ['admin', 'inventory', 'valuation'] as const,
  replenishment: () => ['admin', 'inventory', 'replenishment'] as const,
  reconciliation: () => ['admin', 'inventory', 'reconciliation'] as const,
};

export interface InventoryDashboardData {
  kpis: {
    totalCostValue: number;
    totalRetailValue: number;
    potentialGrossProfit: number;
    totalProducts: number;
    totalSkus: number;
    totalOnHand: number;
    totalAvailable: number;
    totalReserved: number;
    totalDamaged: number;
    totalQuarantined: number;
    totalBlocked: number;
    totalIncoming: number;
    totalInTransit: number;
    damagedValue: number;
    lowStockCount: number;
    outOfStockCount: number;
    openAlertsCount: number;
    activeWarehouses: number;
    pendingTransfers: number;
    pendingReceiving: number;
    pendingAdjustments: number;
  };
  charts: {
    byWarehouse: Array<{ name: string; code: string; onHand: number; available: number; value: number }>;
    byCategory: Array<{ name: string; units: number; value: number }>;
    bySize: Array<{ size: string; units: number }>;
    byColor: Array<{ color: string; units: number }>;
    movementTrend: Array<{ date: string; incoming: number; outgoing: number }>;
    statusBreakdown: Array<{ name: string; value: number }>;
  };
}

export interface WarehouseFull {
  id: string;
  name: string;
  code: string;
  warehouseType: string;
  city: string | null;
  province: string | null;
  country: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  managerName: string | null;
  capacityUnits: number;
  priority: number;
  canReceive: boolean;
  canShip: boolean;
  canPickup: boolean;
  canReturn: boolean;
  isDefault: boolean;
  isActive: boolean;
  skuCount: number;
  totalUnits: number;
  totalReserved: number;
  utilizationPct: number;
  locationCount: number;
}

export const inventoryEnterpriseApi = {
  getDashboard: async () =>
    unwrap<InventoryDashboardData>((await apiClient.get('/admin/inventory/dashboard')).data),
  reconcile: async () =>
    unwrap<{
      totalChecked: number;
      checksPerformed?: string[];
      discrepancyCount: number;
      ledgerDiscrepancies?: number;
      reservationDiscrepancies?: number;
      transitDiscrepancies?: number;
      costLayerDiscrepancies?: number;
      isConsistent: boolean;
      discrepancies: Array<{
        checkType?: string;
        balanceId: string;
        sku: string;
        productName?: string;
        warehouse: string;
        actualQty: number;
        expectedQty: number;
        diff: number;
        financialImpact?: number;
        possibleCause?: string;
      }>;
    }>((await apiClient.get('/admin/inventory/reconciliation')).data),
  backfillCostLayers: async () =>
    unwrap<{ scanned: number; layersCreated: number }>(
      (await apiClient.post('/admin/inventory/cost-layers/backfill', {})).data,
    ),
  getValuation: async () =>
    unwrap<{
      summary: {
        totalCost: number;
        totalRetail: number;
        potentialProfit: number;
        totalLayers: number;
        fifoReferenceCheck: { exampleCogs: number; exampleRemainingValue: number };
      };
      items: Array<{
        id: string;
        sku: string;
        product: string;
        variant: string;
        warehouse: string;
        onHand: number;
        unitCost: number;
        unitRetail: number;
        costValue: number;
        retailValue: number;
        grossMarginPct: number;
      }>;
      layers: Array<{
        id: string;
        sourceType: string;
        sourceRef: string | null;
        receivedQty: number;
        remainingQty: number;
        unitCost: string | number;
        warehouse: { code: string };
        receivedAt: string;
      }>;
    }>((await apiClient.get('/admin/inventory/valuation')).data),
  getReplenishment: async () =>
    unwrap<{
      abcSummary: { aCount: number; bCount: number; cCount: number };
      abcItems: Array<{
        id: string;
        sku: string;
        product: string;
        variant: string;
        warehouse: string;
        onHand: number;
        available: number;
        reorderPoint: number;
        annualValue: number;
        abcClass: string;
        cumulativeShare: number;
      }>;
      recommendations: Array<{
        id: string;
        sku: string;
        product: string;
        warehouse: string;
        available: number;
        reorderPoint: number;
        suggestedOrderQty: number;
        estimatedCost: number;
        abcClass: string;
      }>;
      brokenSizeRuns: Array<{
        productId: string;
        productName: string;
        outSizes: string[];
        inStockSizes: string[];
      }>;
      anomalies: Array<{ id: string; value: number; modifiedZ: number; isAnomaly: boolean }>;
      forecast: {
        status: 'OK' | 'INSUFFICIENT_DATA';
        model: string;
        avgDailyDemand: number | null;
        forecastTotal: number | null;
        mae: number | null;
        wape: number | null;
        points: number[];
      };
    }>((await apiClient.get('/admin/inventory/replenishment')).data),
  queryAi: async (question: string) =>
    unwrap<{ tool: string; answer: string; data: unknown }>(
      (await apiClient.post('/admin/inventory/intelligence/query', { question })).data,
    ),
  listWarehouses: async () =>
    unwrap<WarehouseFull[]>((await apiClient.get('/admin/warehouses')).data),
  upsertWarehouse: async (body: Record<string, unknown>) =>
    unwrap<WarehouseFull>((await apiClient.post('/admin/warehouses', body)).data),
  listLocations: async (warehouseId: string) =>
    unwrap<
      Array<{
        id: string;
        code: string;
        locationType: string;
        zone: string;
        aisle: string;
        rack: string;
        shelf: string;
        bin: string;
        capacityUnits: number;
        occupiedUnits: number;
        isBlocked: boolean;
        layoutX: number;
        layoutY: number;
        layoutW: number;
        layoutH: number;
      }>
    >((await apiClient.get(`/admin/warehouses/${warehouseId}/locations`)).data),
  bulkCreateLocations: async (warehouseId: string, body: Record<string, unknown>) =>
    unwrap((await apiClient.post(`/admin/warehouses/${warehouseId}/locations/bulk`, body)).data),
  listTransfers: async () =>
    unwrap<
      Array<{
        id: string;
        transferNumber: string;
        status: string;
        notes: string | null;
        createdAt: string;
        sourceWarehouse: { id: string; name: string; code: string };
        destinationWarehouse: { id: string; name: string; code: string };
        lines: Array<{
          id: string;
          variantId: string;
          sku: string;
          requestedQty: number;
          dispatchedQty: number;
          receivedQty: number;
          damagedQty: number;
        }>;
      }>
    >((await apiClient.get('/admin/inventory/transfers')).data),
  createTransfer: async (body: Record<string, unknown>) =>
    unwrap((await apiClient.post('/admin/inventory/transfers', body)).data),
  approveTransfer: async (id: string) =>
    unwrap((await apiClient.post(`/admin/inventory/transfers/${id}/approve`, {})).data),
  dispatchTransfer: async (id: string) =>
    unwrap((await apiClient.post(`/admin/inventory/transfers/${id}/dispatch`, {})).data),
  receiveTransfer: async (id: string, body: Record<string, unknown>) =>
    unwrap((await apiClient.post(`/admin/inventory/transfers/${id}/receive`, body)).data),
  listReceipts: async () =>
    unwrap<
      Array<{
        id: string;
        grnNumber: string;
        supplierName: string | null;
        poReference: string | null;
        status: string;
        createdAt: string;
        warehouse: { name: string; code: string };
        lines: Array<{
          id: string;
          sku: string;
          receivedQty: number;
          acceptedQty: number;
          quarantinedQty: number;
          damagedQty: number;
          unitCost: string | number;
        }>;
      }>
    >((await apiClient.get('/admin/inventory/receiving')).data),
  createReceipt: async (body: Record<string, unknown>) =>
    unwrap((await apiClient.post('/admin/inventory/receiving', body)).data),
  postReceipt: async (id: string) =>
    unwrap((await apiClient.post(`/admin/inventory/receiving/${id}/post`, {})).data),
  listAdjustments: async () =>
    unwrap<
      Array<{
        id: string;
        requestNumber: string;
        sku: string;
        adjustmentType: string;
        expectedOnHand: number;
        quantityDelta: number;
        costImpact: string | number;
        reason: string;
        status: string;
        warehouse: { name: string; code: string };
        createdAt: string;
      }>
    >((await apiClient.get('/admin/inventory/adjustment-requests')).data),
  createAdjustment: async (body: Record<string, unknown>) =>
    unwrap((await apiClient.post('/admin/inventory/adjustment-requests', body)).data),
  decideAdjustment: async (id: string, approve: boolean) =>
    unwrap((await apiClient.post(`/admin/inventory/adjustment-requests/${id}/decide`, { approve })).data),
  listCounts: async () =>
    unwrap<
      Array<{
        id: string;
        countNumber: string;
        countType: string;
        isBlind: boolean;
        status: string;
        warehouse: { name: string; code: string };
        lines: Array<{
          id: string;
          sku: string;
          expectedQty: number;
          countedQty: number | null;
          varianceQty: number;
          varianceValue: string | number;
        }>;
        createdAt: string;
      }>
    >((await apiClient.get('/admin/inventory/counts')).data),
  createCount: async (body: Record<string, unknown>) =>
    unwrap((await apiClient.post('/admin/inventory/counts', body)).data),
  submitCount: async (id: string, lines: Array<{ lineId: string; countedQty: number }>) =>
    unwrap((await apiClient.post(`/admin/inventory/counts/${id}/submit`, { lines })).data),
  postCount: async (id: string) =>
    unwrap((await apiClient.post(`/admin/inventory/counts/${id}/post`, {})).data),
};
