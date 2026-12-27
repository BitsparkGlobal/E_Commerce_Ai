'use client';

import { motion } from 'motion/react';
import {
  Bell,
  Grid2x2,
  Menu,
  PanelLeft,
  Search,
  Settings,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ADMIN_MODULES } from '@/config/admin/modules';
import { NAVBAR_PRIMARY_MODULE_IDS } from '@/config/admin/quick-actions';
import { ADMIN_MOTION_EASE } from '@/config/motion';
import type { AdminBootstrapData } from '@/features/admin/api/admin.api';
import { AuraOrb } from '@/features/aura/components/AuraOrb';
import { useAura } from '@/features/aura/components/AuraProvider';
import { cn } from '@/lib/utils';
import { StoreSwitcher } from '../navigation/StoreSwitcher';
import { UserDropdown } from '../navigation/UserDropdown';

export function AdminNavbar({
  bootstrap,
  activeStoreId,
  onSelectStore,
  onToggleSidebar,
  onOpenMobileMenu,
  onOpenSearch,
  onOpenNotifications,
  onLogout,
}: {
  bootstrap: AdminBootstrapData;
  activeStoreId: string | null;
  onSelectStore: (id: string | null) => void;
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onLogout: () => void;
}) {
  const pathname = usePathname();
  const aura = useAura();
  const primaryModules = NAVBAR_PRIMARY_MODULE_IDS.map((id) =>
    ADMIN_MODULES.find((m) => m.id === id),
  ).filter((m): m is (typeof ADMIN_MODULES)[number] => Boolean(m));

  return (
    <header className="sticky top-0 z-30 px-[var(--admin-page-padding)] pt-3">
      <div className="flex h-[var(--admin-navbar-height)] items-center justify-between gap-3 rounded-full bg-white px-2.5 shadow-[var(--admin-shadow-nav)] sm:px-3.5">
        {/* LEFT: Sidebar toggle + FORME wordmark + Store switcher */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[var(--admin-surface-secondary)] text-[var(--admin-text-primary)] transition hover:bg-[var(--admin-surface-hover)] lg:hidden"
          >
            <Menu className="h-[18px] w-[18px]" />
          </button>

          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Toggle sidebar layout"
            title="Toggle sidebar (Ctrl+B)"
            className="hidden h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[var(--admin-surface-secondary)] text-[var(--admin-text-secondary)] transition hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text-primary)] lg:inline-flex"
          >
            <PanelLeft className="h-[17px] w-[17px]" />
          </button>

          <Link
            href="/admin/dashboard"
            className="flex items-center gap-2 rounded-full px-2 py-1 text-[16px] font-semibold tracking-[0.14em] text-[var(--admin-text-primary)]"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#202024] text-[12px] font-semibold tracking-normal text-white">
              F
            </span>
            <span className="hidden sm:inline">FORME</span>
          </Link>

          <StoreSwitcher
            stores={bootstrap.stores}
            activeStoreId={activeStoreId}
            onSelectStore={onSelectStore}
          />
        </div>

        {/* CENTER: Floating Pill Navigation matching reference */}
        <nav
          aria-label="Primary admin navigation"
          className="hidden items-center gap-1 rounded-full bg-[var(--admin-surface-secondary)] p-1 xl:flex"
        >
          {primaryModules.map((mod) => {
            const isActive =
              pathname === mod.href || pathname.startsWith(`${mod.href}/`);
            return (
              <Link
                key={mod.id}
                href={mod.href}
                className={cn(
                  'relative rounded-full px-4 py-2 text-[13.5px] font-medium transition-colors',
                  isActive
                    ? 'text-white'
                    : 'text-[var(--admin-text-primary)] hover:text-[#000000]',
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="admin-nav-active-pill"
                    transition={ADMIN_MOTION_EASE.pill}
                    className="absolute inset-0 rounded-full bg-[#202024]"
                  />
                )}
                <span className="relative z-10">{mod.shortTitle}</span>
              </Link>
            );
          })}
          <Link
            href="/admin/inventory"
            className={cn(
              'relative inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13.5px] font-medium transition-colors',
              pathname.startsWith('/admin/inventory')
                ? 'bg-[#202024] text-white'
                : 'text-[var(--admin-text-primary)] hover:text-[#000000]',
            )}
          >
            <Grid2x2 className="h-3.5 w-3.5" />
            <span>Inventory</span>
          </Link>
        </nav>

        {/* RIGHT: Search, AI, Settings, Notifications, Avatar */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Global search"
            title="Search (Ctrl+K)"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[var(--admin-surface-secondary)] text-[var(--admin-text-primary)] transition hover:bg-[var(--admin-surface-hover)]"
          >
            <Search className="h-[17px] w-[17px]" />
          </button>

          <div className="flex items-center px-0.5">
            <AuraOrb
              state={aura.state}
              size={36}
              compact
              onClick={aura.toggleOpen}
            />
          </div>

          <Link
            href="/admin/settings/storage"
            aria-label="Storage settings"
            title="Storage Settings"
            className="hidden h-10 w-10 items-center justify-center rounded-full bg-[var(--admin-surface-secondary)] text-[var(--admin-text-primary)] transition hover:bg-[var(--admin-surface-hover)] md:inline-flex"
          >
            <Settings className="h-[17px] w-[17px]" />
          </Link>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifications"
            className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[var(--admin-surface-secondary)] text-[var(--admin-text-primary)] transition hover:bg-[var(--admin-surface-hover)]"
          >
            <Bell className="h-[17px] w-[17px]" />
            {bootstrap.unreadNotificationCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5 rounded-full bg-[var(--admin-green)] ring-2 ring-white" />
            )}
          </button>

          <UserDropdown
            admin={bootstrap.admin}
            organizationName={bootstrap.organization?.name}
            onLogout={onLogout}
          />
        </div>
      </div>
    </header>
  );
}
