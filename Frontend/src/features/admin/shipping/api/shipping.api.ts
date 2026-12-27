import { apiClient } from '@/services/api-client';

function unwrap<T>(p: unknown): T {
  return p && typeof p === 'object' && 'data' in p ? (p as { data: T }).data : (p as T);
}

export const shipKeys = {
  all: ['admin', 'shipping'] as const,
  dashboard: () => ['admin', 'shipping', 'dashboard'] as const,
  providers: () => ['admin', 'shipping', 'providers'] as const,
  couriers: () => ['admin', 'shipping', 'couriers'] as const,
  rates: () => ['admin', 'shipping', 'rates'] as const,
  shipments: (params?: Record<string, unknown>) => ['admin', 'shipping', 'shipments', params ?? {}] as const,
  settlements: () => ['admin', 'shipping', 'settlements'] as const,
  riders: () => ['admin', 'shipping', 'riders'] as const,
};

export const shippingApi = {
  getDashboard: async () =>
    unwrap<{
      kpis: {
        totalShipments: number;
        booked: number;
        inTransit: number;
        outForDelivery: number;
        delivered: number;
        failed: number;
        rto: number;
        shippingExpenses: number;
        codOutstanding: number;
        codReceivable: number;
        totalDiscrepancy: number;
        deliverySuccessRate: number | null;
        activeCouriers: number;
        settlementsCount: number;
        activeRiders: number;
      };
      charts: {
        byCourier: Array<{ courier: string; count: number; cost: number }>;
        byCity: Array<{ city: string; count: number }>;
      };
      recentShipments: Array<{
        id: string;
        shipmentNumber: string;
        trackingNumber: string | null;
        providerCode: string;
        destinationCity: string;
        status: string;
        codAmount: number;
        shippingCost: number;
      }>;
    }>((await apiClient.get('/admin/shipping/dashboard')).data),
  listProviders: async () =>
    unwrap<
      Array<{
        providerCode: string;
        name: string;
        website: string;
        priority: string;
        codSupported: boolean;
        trackingSupported: boolean;
      }>
    >((await apiClient.get('/admin/shipping/providers')).data),
  listCouriers: async () =>
    unwrap<
      Array<{
        id: string;
        providerCode: string;
        accountName: string;
        connectionMode: string;
        accountNumber: string | null;
        originCity: string;
        codEnabled: boolean;
        maxWeightKg: string | number;
        isActive: boolean;
        _count?: { rateCards: number; shipments: number };
      }>
    >((await apiClient.get('/admin/shipping/couriers')).data),
  upsertCourier: async (body: Record<string, unknown>) =>
    unwrap((await apiClient.post('/admin/shipping/couriers', body)).data),
  listRates: async () =>
    unwrap<
      Array<{
        id: string;
        serviceName: string;
        originCity: string;
        destinationCity: string;
        baseCharge: string | number;
        incrementKg: string | number;
        incrementCharge: string | number;
        minDeliveryDays: number;
        maxDeliveryDays: number;
        courierAccount: { providerCode: string; accountName: string };
      }>
    >((await apiClient.get('/admin/shipping/rates')).data),
  createRate: async (body: Record<string, unknown>) =>
    unwrap((await apiClient.post('/admin/shipping/rates', body)).data),
  quote: async (body: Record<string, unknown>) =>
    unwrap<{
      source: string;
      ranked: Array<{
        id: string;
        providerCode: string;
        serviceName: string;
        shippingCost: number;
        estimatedDays: number;
        successRatePct: number;
        score: number;
        confidence: string;
      }>;
      formulaPreview?: {
        actualWeightKg: number;
        volumetricWeightKg: number;
        chargeableWeightKg: number;
        additionalIncrements: number;
        totalCharge: number;
      };
    }>((await apiClient.post('/admin/shipping/quotes', body)).data),
  listShipments: async (params?: Record<string, string | number | undefined>) =>
    unwrap<{
      items: Array<{
        id: string;
        shipmentNumber: string;
        trackingNumber: string | null;
        orderNumber: string | null;
        providerCode: string;
        customerName: string;
        destinationCity: string;
        status: string;
        shippingCost: number;
        codAmount: number;
        createdAt: string;
      }>;
      meta: { total: number; page: number; limit: number; totalPages: number };
    }>((await apiClient.get('/admin/shipping/shipments', { params })).data),
  listSettlements: async () =>
    unwrap<
      Array<{
        id: string;
        settlementNumber: string;
        expectedAmount: string | number;
        actualAmount: string | number;
        deductions: string | number;
        variance: string | number;
        status: string;
        bankReference: string | null;
        courierAccount: { providerCode: string; accountName: string };
        createdAt: string;
      }>
    >((await apiClient.get('/admin/shipping/settlements')).data),
  recordSettlement: async (body: Record<string, unknown>) =>
    unwrap((await apiClient.post('/admin/shipping/settlements', body)).data),
  listRiders: async () =>
    unwrap<
      Array<{
        id: string;
        name: string;
        phone: string;
        vehicleType: string;
        zone: string | null;
        maxParcels: number;
        codLimit: string | number;
        isActive: boolean;
      }>
    >((await apiClient.get('/admin/shipping/riders')).data),
  createRider: async (body: Record<string, unknown>) =>
    unwrap((await apiClient.post('/admin/shipping/riders', body)).data),
};
