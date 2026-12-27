'use client';

import { create } from 'zustand';
import type { SidebarMode, TableDensity } from '@/features/admin/api/admin.api';

interface AdminUIState {
  sidebarMode: SidebarMode;
  mobileMenuOpen: boolean;
  commandPaletteOpen: boolean;
  notificationsOpen: boolean;
  tableDensity: TableDensity;
  activeStoreId: string | null;
  setSidebarMode: (mode: SidebarMode) => void;
  cycleSidebarMode: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setNotificationsOpen: (open: boolean) => void;
  setTableDensity: (density: TableDensity) => void;
  setActiveStoreId: (id: string | null) => void;
}

export const useAdminUIStore = create<AdminUIState>((set) => ({
  sidebarMode: 'hidden', // Reference-matching default
  mobileMenuOpen: false,
  commandPaletteOpen: false,
  notificationsOpen: false,
  tableDensity: 'comfortable',
  activeStoreId: null,
  setSidebarMode: (sidebarMode) => set({ sidebarMode }),
  cycleSidebarMode: () =>
    set((s) => ({
      sidebarMode:
        s.sidebarMode === 'hidden'
          ? 'expanded'
          : s.sidebarMode === 'expanded'
            ? 'compact'
            : 'hidden',
    })),
  setMobileMenuOpen: (mobileMenuOpen) => set({ mobileMenuOpen }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setNotificationsOpen: (notificationsOpen) => set({ notificationsOpen }),
  setTableDensity: (tableDensity) => set({ tableDensity }),
  setActiveStoreId: (activeStoreId) => set({ activeStoreId }),
}));
