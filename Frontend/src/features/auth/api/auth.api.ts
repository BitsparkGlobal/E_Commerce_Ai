import { apiClient } from '@/services/api-client';
import type { ActiveSession, ApiEnvelope, AuthUser, SecurityEventItem } from '../types/auth.types';

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export type LoginResponse =
  | { user: AuthUser; redirectTo: string; csrfToken: string }
  | { requiresEmailVerification: true; challengeId: string; email: string; redirectTo: string }
  | { requiresMfa: true; mfaToken: string; redirectTo: string };

export const authApi = {
  async register(payload: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    password: string;
    acceptTerms: boolean;
  }) {
    const { data } = await apiClient.post<
      ApiEnvelope<{
        requiresEmailVerification: true;
        challengeId: string;
        email: string;
        expiresAt: string;
        resendAvailableAt: string;
        redirectTo: string;
      }>
    >('/auth/register', payload);
    return data.data;
  },

  async login(payload: LoginPayload) {
    const { data } = await apiClient.post<ApiEnvelope<LoginResponse>>('/auth/login', payload);
    return data.data;
  },

  async logout() {
    const { data } = await apiClient.post<ApiEnvelope<{ loggedOut: boolean }>>('/auth/logout');
    return data.data;
  },

  async logoutAll() {
    const { data } = await apiClient.post<ApiEnvelope<{ loggedOutAll: boolean }>>('/auth/logout-all');
    return data.data;
  },

  async me() {
    const { data } = await apiClient.get<ApiEnvelope<AuthUser>>('/auth/me');
    return data.data;
  },

  async refresh() {
    const { data } = await apiClient.post<ApiEnvelope<{ refreshed: boolean }>>('/auth/refresh');
    return data.data;
  },

  async verifyEmail(payload: { challengeId: string; code: string }) {
    const { data } = await apiClient.post<ApiEnvelope<{ verified: boolean; redirectTo: string }>>(
      '/auth/verify-email',
      payload,
    );
    return data.data;
  },

  async resendVerification(email: string) {
    const { data } = await apiClient.post<
      ApiEnvelope<{ sent: boolean; challengeId?: string; message: string }>
    >('/auth/resend-verification', { email });
    return data.data;
  },

  async forgotPassword(email: string) {
    const { data } = await apiClient.post<
      ApiEnvelope<{ sent: boolean; challengeId?: string; message: string }>
    >('/auth/forgot-password', { email });
    return data.data;
  },

  async verifyOtp(payload: {
    challengeId: string;
    code: string;
    purpose: 'EMAIL_VERIFICATION' | 'PASSWORD_RESET' | 'SENSITIVE_ACTION' | 'LOGIN_VERIFICATION';
  }) {
    const { data } = await apiClient.post<
      ApiEnvelope<{ verified: boolean; resetToken?: string; redirectTo?: string }>
    >('/auth/verify-otp', payload);
    return data.data;
  },

  async resetPassword(payload: { resetToken: string; newPassword: string }) {
    const { data } = await apiClient.post<ApiEnvelope<{ reset: boolean; redirectTo: string }>>(
      '/auth/reset-password',
      payload,
    );
    return data.data;
  },

  async changePassword(payload: { currentPassword: string; newPassword: string }) {
    const { data } = await apiClient.post<ApiEnvelope<{ changed: boolean }>>(
      '/auth/change-password',
      payload,
    );
    return data.data;
  },

  async getSessions() {
    const { data } = await apiClient.get<ApiEnvelope<ActiveSession[]>>('/auth/sessions');
    return data.data;
  },

  async revokeSession(id: string) {
    const { data } = await apiClient.delete<ApiEnvelope<{ revoked: boolean }>>(`/auth/sessions/${id}`);
    return data.data;
  },

  async getSecurityActivity() {
    const { data } = await apiClient.get<
      ApiEnvelope<{ events: SecurityEventItem[]; remainingRecoveryCodes: number }>
    >('/auth/security/activity');
    return data.data;
  },

  async setupTwoFactor() {
    const { data } = await apiClient.post<
      ApiEnvelope<{ secret: string; otpauthUrl: string; qrCodeDataUrl: string }>
    >('/auth/2fa/setup');
    return data.data;
  },

  async confirmTwoFactor(code: string) {
    const { data } = await apiClient.post<
      ApiEnvelope<{ enabled: boolean; recoveryCodes: string[] }>
    >('/auth/2fa/confirm', { code });
    return data.data;
  },

  async verifyTwoFactor(payload: { mfaToken: string; code: string }) {
    const { data } = await apiClient.post<
      ApiEnvelope<{ user: AuthUser; redirectTo: string; csrfToken: string }>
    >('/auth/2fa/verify', payload);
    return data.data;
  },

  async disableTwoFactor(payload: { password: string; code: string }) {
    const { data } = await apiClient.post<ApiEnvelope<{ disabled: boolean }>>(
      '/auth/2fa/disable',
      payload,
    );
    return data.data;
  },

  async regenerateRecoveryCodes(code: string) {
    const { data } = await apiClient.post<ApiEnvelope<{ recoveryCodes: string[] }>>(
      '/auth/2fa/recovery',
      { code },
    );
    return data.data;
  },
};
