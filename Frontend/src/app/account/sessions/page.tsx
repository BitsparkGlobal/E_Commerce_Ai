'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Laptop, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { AUTH_ROUTES } from '@/config/brand.config';
import { authApi } from '@/features/auth/api/auth.api';

export default function ActiveSessionsPage() {
  const queryClient = useQueryClient();
  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: authApi.getSessions,
  });

  const handleRevoke = async (id: string) => {
    try {
      await authApi.revokeSession(id);
      toast.success('Session revoked.');
      void queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    } catch {
      toast.error('Failed to revoke session.');
    }
  };

  const handleLogoutAll = async () => {
    await authApi.logoutAll();
    toast.success('All sessions signed out.');
    window.location.href = AUTH_ROUTES.login;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-tight font-medium tracking-[-0.025em] text-[var(--admin-text-primary)]">
            Active Sessions
          </h1>
          <p className="mt-1 text-[13.5px] text-[var(--admin-text-secondary)]">
            Manage devices currently signed into your FORME account.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogoutAll}
          className="cursor-pointer rounded-full border border-[var(--admin-red)]/30 bg-[var(--admin-red-light)] px-4 py-2 text-[12.5px] font-medium text-[var(--admin-red-dark)] transition hover:bg-[#fbd5d7]"
        >
          Sign out all devices
        </button>
      </div>

      <div className="admin-card divide-y divide-[var(--admin-divider)]">
        {isLoading ? (
          <div className="p-6 text-[13px] text-[var(--admin-text-secondary)]">
            Loading active sessions...
          </div>
        ) : (
          sessions.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--admin-surface-secondary)] text-[var(--admin-text-secondary)]">
                  <Laptop className="h-4.5 w-4.5" />
                </span>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-[14px] font-medium text-[var(--admin-text-primary)]">
                    <span>{s.deviceName || 'Unknown device'}</span>
                    {s.isCurrent && <StatusBadge label="Current" tone="green" />}
                  </div>
                  <p className="text-[12px] text-[var(--admin-text-secondary)]">
                    IP: {s.ipAddress || 'Unknown'} · Last active:{' '}
                    {new Date(s.lastActiveAt).toLocaleString()}
                  </p>
                </div>
              </div>
              {!s.isCurrent && (
                <button
                  type="button"
                  onClick={() => handleRevoke(s.id)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[var(--admin-text-primary)] transition hover:border-[var(--admin-red)] hover:text-[var(--admin-red-dark)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Revoke
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
