'use client';

import type { ReactNode } from 'react';
import { hasPermission } from '@/config/admin/permissions';

interface PermissionGateProps {
  permissions: readonly string[];
  required?: readonly string[];
  fallback?: ReactNode;
  children: ReactNode;
}

export function PermissionGate({
  permissions,
  required,
  fallback = null,
  children,
}: PermissionGateProps) {
  if (!hasPermission(permissions, required)) return <>{fallback}</>;
  return <>{children}</>;
}

export function RoleGate({
  roles,
  allowed,
  fallback = null,
  children,
}: {
  roles: readonly string[];
  allowed: readonly string[];
  fallback?: ReactNode;
  children: ReactNode;
}) {
  if (!allowed.some((r) => roles.includes(r))) return <>{fallback}</>;
  return <>{children}</>;
}
