'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { toast } from 'sonner';
import { findModuleByPath } from '@/config/admin/modules';
import { adminApi } from '@/features/admin/api/admin.api';
import { adminQueryKeys } from '@/features/admin/api/query-keys';
import { authApi } from '@/features/auth/api/auth.api';
import { useAdminUIStore } from '@/stores/admin-ui.store';
import { AdminNavbar } from './AdminNavbar';
import { AdminSidebar } from './AdminSidebar';
import { AuraOverlay } from '@/features/aura/components/AuraOverlay';
import { NotificationDrawer } from '../notifications/NotificationDrawer';
import { CommandPalette } from '../search/CommandPalette';

export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();

  const {
    sidebarMode,
    mobileMenuOpen,
    commandPaletteOpen,
    notificationsOpen,
    activeStoreId,
    setSidebarMode,
    cycleSidebarMode,
    setMobileMenuOpen,
    setCommandPaletteOpen,
    setNotificationsOpen,
    setActiveStoreId,
  } = useAdminUIStore();

  const {
    data: bootstrap,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: adminQueryKeys.bootstrap(),
    queryFn: adminApi.bootstrap,
    retry: false,
    staleTime: 60_000,
  });

  const httpStatus = (error as { response?: { status?: number } } | null)?.response?.status ?? null;
  const isAuthFailure = isError && (httpStatus === 401);
  const isForbiddenFailure = isError && (httpStatus === 403);
  const isServiceOutage = isError && !isAuthFailure && !isForbiddenFailure;

  // Sync persisted server preferences once on bootstrap load
  useEffect(() => {
    if (!bootstrap) return;
    setSidebarMode(bootstrap.preferences.sidebarMode || 'hidden');
    setActiveStoreId(bootstrap.preferences.activeStoreId ?? null);
  }, [bootstrap, setSidebarMode, setActiveStoreId]);

  // Global keyboard shortcuts: Ctrl/Cmd+K & Ctrl/Cmd+B
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        const next =
          sidebarMode === 'hidden' ? 'expanded' : sidebarMode === 'expanded' ? 'compact' : 'hidden';
        setSidebarMode(next);
        void adminApi.updatePreferences({ sidebarMode: next }).catch(() => undefined);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commandPaletteOpen, setCommandPaletteOpen, sidebarMode, setSidebarMode]);

  // Record recently visited module
  useEffect(() => {
    if (!bootstrap) return;
    const matched = findModuleByPath(pathname);
    if (!matched) return;
    void adminApi
      .recordRecent({
        moduleId: matched.module.id,
        path: pathname,
        title: matched.child?.label || matched.module.title,
      })
      .catch(() => undefined);
  }, [pathname, bootstrap]);

  // Redirect safely in an effect — distinguish 401 session expiry from backend outages!
  useEffect(() => {
    if (isLoading) return;
    if (isAuthFailure) {
      router.replace('/login');
      return;
    }
    if (isForbiddenFailure) {
      router.replace('/unauthorized');
      return;
    }
    if (bootstrap && !bootstrap.admin.roles.includes('ADMIN')) {
      router.replace('/unauthorized');
    }
  }, [isLoading, isAuthFailure, isForbiddenFailure, bootstrap, router]);

  if (isServiceOutage) {
    return (
      <div className="admin-root flex min-h-[100dvh] items-center justify-center p-6">
        <div className="max-w-md space-y-3 rounded-2xl border border-[var(--admin-border)] bg-white p-6 text-center shadow-sm">
          <h1 className="text-[18px] font-semibold text-[#171717]">Service Temporarily Unavailable</h1>
          <p className="text-[13px] text-[var(--admin-text-secondary)]">
            We could not reach the FORME API server. Your session has not been cleared — please retry.
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex h-9 cursor-pointer items-center rounded-full bg-[#202024] px-5 text-[12.5px] font-medium text-white"
          >
            Retry Connection
          </button>
        </div>
        <div className="hidden" aria-hidden="true">
          {children}
        </div>
      </div>
    );
  }

  if (!bootstrap || !bootstrap.admin.roles.includes('ADMIN')) {
    return (
      <div className="admin-root flex min-h-[100dvh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#202024]/15 border-t-[#202024]" />
          <p className="text-[13px] text-[var(--admin-text-secondary)]">
            Loading FORME Workspace...
          </p>
        </div>
        {/* Keep route segment mounted for Next.js Instant Navigation validation */}
        <div className="hidden" aria-hidden="true">
          {children}
        </div>
      </div>
    );
  }

  const handleToggleSidebar = () => {
    cycleSidebarMode();
    const next =
      sidebarMode === 'hidden' ? 'expanded' : sidebarMode === 'expanded' ? 'compact' : 'hidden';
    void adminApi.updatePreferences({ sidebarMode: next }).catch(() => undefined);
  };

  const handleSelectStore = async (storeId: string | null) => {
    setActiveStoreId(storeId);
    try {
      await adminApi.setActiveStore(storeId);
      await qc.invalidateQueries({ queryKey: adminQueryKeys.bootstrap() });
      toast.success(storeId ? 'Store context switched.' : 'Viewing all authorized stores.');
    } catch {
      toast.error('Unable to switch store.');
    }
  };

  const handleToggleFavorite = async (moduleId: string) => {
    const isFav = bootstrap.favorites.includes(moduleId);
    try {
      if (isFav) {
        await adminApi.removeFavorite(moduleId);
        toast.success('Removed from pinned modules.');
      } else {
        await adminApi.addFavorite(moduleId);
        toast.success('Pinned to sidebar.');
      }
      await qc.invalidateQueries({ queryKey: adminQueryKeys.bootstrap() });
    } catch {
      toast.error('Unable to update pinned modules.');
    }
  };

  const handleLogout = async () => {
    await authApi.logout().catch(() => undefined);
    qc.clear();
    toast.success('Signed out.');
    router.push('/login');
  };

  return (
    <div className="admin-root flex min-h-[100dvh] flex-col">
      <AdminNavbar
        bootstrap={bootstrap}
        activeStoreId={activeStoreId}
        onSelectStore={handleSelectStore}
        onToggleSidebar={handleToggleSidebar}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
        onOpenSearch={() => setCommandPaletteOpen(true)}
        onOpenNotifications={() => setNotificationsOpen(true)}
        onLogout={handleLogout}
      />

      <div className="mx-auto flex w-full max-w-[1600px] flex-1 gap-[var(--admin-content-gap)] px-[var(--admin-page-padding)] py-5">
        <AdminSidebar
          mode={sidebarMode}
          mobileOpen={mobileMenuOpen}
          admin={bootstrap.admin}
          permissions={bootstrap.admin.permissions}
          favorites={bootstrap.favorites}
          recent={bootstrap.recent}
          onSetMode={(m) => {
            setSidebarMode(m);
            void adminApi.updatePreferences({ sidebarMode: m }).catch(() => undefined);
          }}
          onToggleFavorite={handleToggleFavorite}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <main className="min-w-0 flex-1">{children}</main>
      </div>

      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        permissions={bootstrap.admin.permissions}
        favorites={bootstrap.favorites}
      />

      <NotificationDrawer open={notificationsOpen} onClose={() => setNotificationsOpen(false)} />

      <AuraOverlay />
    </div>
  );
}
