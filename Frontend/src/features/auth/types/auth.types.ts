export type UserRole = 'USER' | 'ADMIN';
export type UserStatus = 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED' | 'DISABLED';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  status: UserStatus;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  mfaEnabled: boolean;
  mfaRequired: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  roles: UserRole[];
  permissions: string[];
  redirectTo: string;
}

export interface ActiveSession {
  id: string;
  deviceName: string | null;
  browser: string | null;
  os: string | null;
  ipAddress: string | null;
  rememberMe: boolean;
  lastActiveAt: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface SecurityEventItem {
  id: string;
  type: string;
  severity: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  timestamp: string;
  path?: string;
}
