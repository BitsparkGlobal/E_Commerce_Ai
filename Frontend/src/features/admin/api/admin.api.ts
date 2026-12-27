import { apiClient } from '@/services/api-client';
import type { ApiEnvelope } from '@/features/auth/types/auth.types';

export type SidebarMode = 'hidden' | 'compact' | 'expanded';
export type TableDensity = 'compact' | 'comfortable' | 'spacious';

export interface AdminStoreItem {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  type: string;
  currency: string;
  brand?: { id: string; name: string; slug: string; logoUrl: string | null } | null;
}

export interface AdminPreferenceData {
  id: string;
  sidebarMode: SidebarMode;
  defaultLandingRoute: string;
  tableDensity: TableDensity;
  activeStoreId: string | null;
  dashboardConfig?: Record<string, unknown> | null;
}

export interface AdminRecentModuleItem {
  id: string;
  moduleId: string;
  path: string;
  title: string;
  visitedAt: string;
}

export interface AdminNotificationItem {
  id: string;
  recipientId: string;
  category: string;
  priority: string;
  title: string;
  message: string;
  actionUrl: string | null;
  createdAt: string;
  readAt: string | null;
  isRead: boolean;
}

export interface AdminBootstrapData {
  admin: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    roles: string[];
    permissions: string[];
    mfaEnabled: boolean;
  };
  organization: {
    id: string;
    name: string;
    slug: string;
    defaultCurrency: string;
    timezone: string;
  } | null;
  stores: AdminStoreItem[];
  activeStore: AdminStoreItem | null;
  preferences: AdminPreferenceData;
  favorites: string[];
  recent: AdminRecentModuleItem[];
  unreadNotificationCount: number;
  features: {
    devShowcase: boolean;
    aiAssistant: boolean;
    realtimeNotifications: boolean;
  };
}

export const adminApi = {
  async bootstrap() {
    const { data } = await apiClient.get<ApiEnvelope<AdminBootstrapData>>('/admin/bootstrap');
    return data.data;
  },
  async updatePreferences(payload: Partial<Pick<AdminPreferenceData, 'sidebarMode' | 'defaultLandingRoute' | 'tableDensity'>>) {
    const { data } = await apiClient.patch<ApiEnvelope<AdminPreferenceData>>('/admin/preferences', payload);
    return data.data;
  },
  async addFavorite(moduleId: string) {
    const { data } = await apiClient.post<ApiEnvelope<string[]>>('/admin/favorites', { moduleId });
    return data.data;
  },
  async removeFavorite(moduleId: string) {
    const { data } = await apiClient.delete<ApiEnvelope<string[]>>(`/admin/favorites/${moduleId}`);
    return data.data;
  },
  async recordRecent(payload: { moduleId: string; path: string; title: string }) {
    const { data } = await apiClient.post<ApiEnvelope<AdminRecentModuleItem[]>>('/admin/recent', payload);
    return data.data;
  },
  async setActiveStore(storeId: string | null) {
    const { data } = await apiClient.patch<ApiEnvelope<{ activeStoreId: string | null; activeStore: AdminStoreItem | null }>>('/admin/active-store', { storeId });
    return data.data;
  },
  async getNotifications(filter: 'all' | 'unread' | 'read' = 'all') {
    const { data } = await apiClient.get<ApiEnvelope<AdminNotificationItem[]>>('/admin/notifications', { params: { filter } });
    return data.data;
  },
  async markNotificationRead(id: string) {
    const { data } = await apiClient.patch<ApiEnvelope<{ count: number }>>(`/admin/notifications/${id}/read`);
    return data.data;
  },
  async markAllNotificationsRead() {
    const { data } = await apiClient.patch<ApiEnvelope<{ count: number }>>('/admin/notifications/read-all');
    return data.data;
  },
};
