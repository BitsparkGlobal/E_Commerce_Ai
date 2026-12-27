'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Smartphone,
  User,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Logo } from '@/components/ui/logo';
import { AUTH_ROUTES } from '@/config/brand.config';
import { ADMIN_MOTION_EASE, ADMIN_MOTION_PRESETS } from '@/config/motion';
import { authApi } from '@/features/auth/api/auth.api';
import { cn } from '@/lib/utils';

const ACCOUNT_NAV = [
  { href: '/account', label: 'Overview', icon: User, exact: true },
  { href: '/account/profile', label: 'Profile', icon: User, exact: false },
  { href: '/account/security', label: 'Security & 2FA', icon: ShieldCheck, exact: false },
  { href: '/account/sessions', label: 'Active Sessions', icon: Smartphone, exact: false },
  { href: '/account/change-password', label: 'Change Password', icon: KeyRound, exact: false },
] as const;

function AccountSidebarContent({
  user,
  onNavigate,
  onLogout,
}: {
  user?: { firstName: string; lastName: string; email: string; roles: string[] };
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  const pathname = usePathname();
  const initials = user
    ? `${user.firstName?.[0] ?? 'U'}${user.lastName?.[0] ?? ''}`.toUpperCase()
    : 'FS';
  const isAdmin = Boolean(user?.roles.includes('ADMIN'));

  return (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div className="flex items-center justify-between border-b border-[var(--admin-divider)] px-5 py-4">
        <Link href="/" onClick={onNavigate}>
          <Logo size="md" />
        </Link>
        <span className="rounded-full bg-[var(--admin-surface-secondary)] px-2 py-0.5 text-[10px] font-medium text-[var(--admin-text-secondary)]">
          Account
        </span>
      </div>

      {/* User card */}
      <div className="mx-3 mt-3 rounded-2xl bg-[var(--admin-surface-secondary)] p-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#202024] text-[12px] font-medium text-white">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-medium text-[var(--admin-text-primary)]">
              {user ? `${user.firstName} ${user.lastName}` : 'Loading...'}
            </div>
            <div className="truncate text-[11px] text-[var(--admin-text-muted)]">
              {user?.email ?? 'Verifying session'}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav aria-label="Account navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <div className="px-2.5 pb-1 text-[10.5px] font-semibold tracking-[0.08em] text-[var(--admin-text-muted)] uppercase">
          Manage Account
        </div>
        {ACCOUNT_NAV.map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                'relative flex items-center gap-2.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors',
                active
                  ? 'text-white'
                  : 'text-[var(--admin-text-primary)] hover:bg-[var(--admin-surface-secondary)]',
              )}
            >
              {active && (
                <motion.span
                  layoutId="account-nav-active-pill"
                  transition={ADMIN_MOTION_EASE.pill}
                  className="absolute inset-0 rounded-full bg-[#202024]"
                />
              )}
              <Icon className="relative z-10 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span className="relative z-10">{item.label}</span>
            </Link>
          );
        })}

        {isAdmin && (
          <div className="pt-3">
            <div className="px-2.5 pb-1 text-[10.5px] font-semibold tracking-[0.08em] text-[var(--admin-text-muted)] uppercase">
              Administration
            </div>
            <Link
              href={AUTH_ROUTES.adminDashboard}
              onClick={onNavigate}
              className="flex items-center gap-2.5 rounded-full border border-[var(--admin-border)] bg-white px-3.5 py-2 text-[13px] font-medium text-[var(--admin-text-primary)] transition hover:bg-[var(--admin-surface-hover)]"
            >
              <LayoutDashboard className="h-4 w-4 shrink-0 text-[var(--admin-text-secondary)]" />
              <span>Admin Console</span>
            </Link>
          </div>
        )}
      </nav>

      {/* Footer */}
      <div className="space-y-1.5 border-t border-[var(--admin-divider)] p-3">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-full px-3.5 py-2 text-[12.5px] font-medium text-[var(--admin-text-secondary)] transition hover:bg-[var(--admin-surface-secondary)] hover:text-[var(--admin-text-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to shop</span>
        </Link>
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full cursor-pointer items-center gap-2 rounded-full px-3.5 py-2 text-[12.5px] font-medium text-[var(--admin-red-dark)] transition hover:bg-[var(--admin-red-light)]"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );
}

export function AccountShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);

  const { data: user, isLoading, isError } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: authApi.me,
    retry: false,
  });

  useEffect(() => {
    if (!isLoading && (isError || !user)) {
      router.replace(AUTH_ROUTES.sessionExpired);
    }
  }, [isLoading, isError, user, router]);

  const handleLogout = async () => {
    await authApi.logout().catch(() => undefined);
    qc.clear();
    toast.success('Signed out.');
    router.push(AUTH_ROUTES.login);
  };

  return (
    <div className="admin-root flex min-h-[100dvh] flex-col">
      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--admin-border)] bg-white px-4 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open account navigation"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[var(--admin-surface-secondary)]"
        >
          <Menu className="h-4 w-4" />
        </button>
        <Logo size="sm" />
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Sign out"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--admin-red-dark)]"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </header>

      {/* Main layout with persistent custom sidebar */}
      <div className="mx-auto flex w-full max-w-[1320px] flex-1 gap-5 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
        <aside className="sticky top-7 hidden h-[calc(100dvh-56px)] w-[256px] shrink-0 overflow-hidden rounded-[22px] border border-[var(--admin-border)] bg-white shadow-[var(--admin-shadow-card)] lg:block">
          <AccountSidebarContent user={user} onLogout={handleLogout} />
        </aside>

        <main className="min-w-0 flex-1">
          {isLoading ? (
            <div className="flex min-h-[240px] items-center justify-center">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#202024]/15 border-t-[#202024]" />
              <div className="hidden" aria-hidden="true">
                {children}
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              {...ADMIN_MOTION_PRESETS.fadeIn}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-black/25 backdrop-blur-[1px] lg:hidden"
            />
            <motion.aside
              {...ADMIN_MOTION_PRESETS.drawerLeft}
              className="fixed top-0 bottom-0 left-0 z-50 w-[276px] bg-white shadow-[var(--admin-shadow-modal)] lg:hidden"
            >
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="absolute top-3.5 right-3.5 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[var(--admin-surface-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
              <AccountSidebarContent
                user={user}
                onNavigate={() => setMobileOpen(false)}
                onLogout={handleLogout}
              />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
