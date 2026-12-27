'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, KeyRound, ShieldCheck, Smartphone, User } from 'lucide-react';
import Link from 'next/link';
import { MetricIcon } from '@/components/admin/dashboard/StatCard';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { AUTH_ROUTES } from '@/config/brand.config';
import { authApi } from '@/features/auth/api/auth.api';

export default function AccountPage() {
  const { data: user } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: authApi.me,
    retry: false,
  });

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div className="admin-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-[26px] leading-tight font-medium tracking-[-0.025em] text-[var(--admin-text-primary)]">
              {user.firstName} {user.lastName}
            </h1>
            <StatusBadge label={user.status} tone="green" />
          </div>
          <p className="text-[13.5px] text-[var(--admin-text-secondary)]">{user.email}</p>
        </div>
        <StatusBadge label={user.roles.join(', ')} tone="blue" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          href={AUTH_ROUTES.accountSecurity}
          className="admin-card admin-card-interactive flex items-start justify-between gap-4 p-5"
        >
          <div className="space-y-3">
            <MetricIcon icon={ShieldCheck} accent="green" />
            <div>
              <h2 className="text-[15px] font-medium text-[var(--admin-text-primary)]">
                Account Security
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[var(--admin-text-secondary)]">
                Manage two-factor authentication, recovery codes & activity log.
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--admin-text-muted)]" />
        </Link>

        <Link
          href={AUTH_ROUTES.accountSessions}
          className="admin-card admin-card-interactive flex items-start justify-between gap-4 p-5"
        >
          <div className="space-y-3">
            <MetricIcon icon={Smartphone} accent="blue" />
            <div>
              <h2 className="text-[15px] font-medium text-[var(--admin-text-primary)]">
                Active Sessions
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[var(--admin-text-secondary)]">
                Inspect and revoke signed-in browsers and devices.
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--admin-text-muted)]" />
        </Link>

        <Link
          href={AUTH_ROUTES.changePassword}
          className="admin-card admin-card-interactive flex items-start justify-between gap-4 p-5"
        >
          <div className="space-y-3">
            <MetricIcon icon={KeyRound} accent="purple" />
            <div>
              <h2 className="text-[15px] font-medium text-[var(--admin-text-primary)]">
                Change Password
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[var(--admin-text-secondary)]">
                Update your password and rotate your active session securely.
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--admin-text-muted)]" />
        </Link>

        <div className="admin-card flex flex-col justify-between p-5">
          <MetricIcon icon={User} accent="pink" />
          <div className="mt-3">
            <h2 className="text-[15px] font-medium text-[var(--admin-text-primary)]">
              Account Summary
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[var(--admin-text-secondary)]">
              Email verification:{' '}
              <strong className="font-medium text-[var(--admin-text-primary)]">
                {user.emailVerified ? 'Verified' : 'Pending'}
              </strong>{' '}
              · 2FA:{' '}
              <strong className="font-medium text-[var(--admin-text-primary)]">
                {user.mfaEnabled ? 'Enabled' : 'Disabled'}
              </strong>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
