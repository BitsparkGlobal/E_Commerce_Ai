import { apiClient } from '@/services/api-client';

function unwrap<T>(p: unknown): T {
  return p && typeof p === 'object' && 'data' in p ? (p as { data: T }).data : (p as T);
}

export const orderKeys = {
  all: ['admin', 'orders'] as const,
  dashboard: () => ['admin', 'orders', 'dashboard'] as const,
  list: (params?: Record<string, unknown>) => ['admin', 'orders', 'list', params ?? {}] as const,
  detail: (id: string) => ['admin', 'orders', 'detail', id] as const,
};

export interface OrderDashboardData {
  kpis: {
    totalOrders: number;
    grossPlacedValue: number;
    confirmedValue: number;
    collectedPayments: number;
    codOutstanding: number;
    avgOrderValue: number;
    pendingConfirmation: number;
    underReview: number;
    processing: number;
    readyToShip: number;
    inTransit: number;
    delivered: number;
    cancelled: number;
  };
  charts: {
    byStatus: Array<{ status: string; count: number }>;
    byPayment: Array<{ method: string; count: number }>;
    byCity: Array<{ city: string; orders: number; value: number }>;
    byChannel: Array<{ channel: string; orders: number; value: number }>;
  };
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    orderStatus: string;
    paymentStatus: string;
    grandTotal: number;
    createdAt: string;
  }>;
}

export interface OrderListRow {
  id: string;
  orderNumber: string;
  trackingToken: string;
  salesChannel: string;
  orderStatus: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  shipmentStatus: string;
  paymentMethod: string;
  customerName: string;
  customerPhone: string;
  shippingCity: string | null;
  grandTotal: number;
  paidAmount: number;
  codAmount: number;
  riskScore: number;
  riskLevel: string;
  totalQuantity: number;
  itemCount: number;
  thumbnails: string[];
  createdAt: string;
}

export interface OrderDetailData {
  id: string;
  orderNumber: string;
  trackingToken: string;
  salesChannel: string;
  orderStatus: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  shipmentStatus: string;
  paymentMethod: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  shippingCity: string | null;
  grossSubtotal: number;
  itemDiscountTotal: number;
  orderDiscountTotal: number;
  couponCode: string | null;
  couponDiscountTotal: number;
  taxTotal: number;
  shippingCharge: number;
  codCharge: number;
  grandTotal: number;
  paidAmount: number;
  codAmount: number;
  codCollectedAmount: number;
  codSettled: boolean;
  outstandingBalance: number;
  riskScore: number;
  riskLevel: string;
  riskSignals: string[] | null;
  courierName: string | null;
  trackingNumber: string | null;
  customerNote: string | null;
  createdAt: string;
  items: Array<{
    id: string;
    productTitle: string;
    variantTitle: string;
    sku: string;
    thumbnailUrl: string | null;
    quantity: number;
    dispatchedQty: number;
    cancelledQty: number;
    listPrice: string | number;
    unitPrice: string | number;
    discountAmount: string | number;
    lineTotal: string | number;
  }>;
  addresses: Array<{
    id: string;
    type: string;
    fullName: string;
    phone: string;
    city: string;
    area: string | null;
    streetLine: string;
    instructions: string | null;
  }>;
  payments: Array<{
    id: string;
    paymentNumber: string;
    method: string;
    amount: string | number;
    status: string;
    reference: string | null;
    createdAt: string;
  }>;
  statusHistory: Array<{
    id: string;
    field: string;
    previousStatus: string | null;
    newStatus: string;
    reason: string | null;
    createdAt: string;
  }>;
  notes: Array<{
    id: string;
    isInternal: boolean;
    body: string;
    createdAt: string;
  }>;
}

export const ordersApi = {
  getDashboard: async () =>
    unwrap<OrderDashboardData>((await apiClient.get('/admin/orders/dashboard')).data),
  listOrders: async (params?: Record<string, string | number | undefined>) =>
    unwrap<{ items: OrderListRow[]; meta: { total: number; page: number; limit: number; totalPages: number } }>(
      (await apiClient.get('/admin/orders', { params })).data,
    ),
  getOrder: async (id: string) =>
    unwrap<OrderDetailData>((await apiClient.get(`/admin/orders/${id}`)).data),
  createOrder: async (body: Record<string, unknown>) =>
    unwrap<OrderDetailData>((await apiClient.post('/admin/orders', body)).data),
  dispatchOrder: async (id: string, body: { courierName?: string; trackingNumber?: string }) =>
    unwrap((await apiClient.post(`/admin/orders/${id}/dispatch`, body)).data),
  deliverOrder: async (id: string) =>
    unwrap((await apiClient.post(`/admin/orders/${id}/deliver`, {})).data),
  cancelOrder: async (id: string, reason?: string) =>
    unwrap((await apiClient.post(`/admin/orders/${id}/cancel`, { reason })).data),
  recordPayment: async (id: string, body: { amount: number; method: string; reference?: string; notes?: string }) =>
    unwrap((await apiClient.post(`/admin/orders/${id}/payments`, body)).data),
  addNote: async (id: string, body: string, isInternal = true) =>
    unwrap((await apiClient.post(`/admin/orders/${id}/notes`, { body, isInternal })).data),
  queryAi: async (question: string) =>
    unwrap<{ tool: string; answer: string }>((await apiClient.post('/admin/orders/intelligence/query', { question })).data),
};
