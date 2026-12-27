'use client';

import { Wifi, WifiOff } from 'lucide-react';
import type { RealtimeStatus } from '../hooks/useDashboardRealtime';

export function RealtimeConnectionStatus({ status }: { status: RealtimeStatus }) {
  const connected = status === 'connected';
  return (
    <span
      title={connected ? 'Live updates connected' : 'Using authoritative polling fallback'}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
        connected
          ? 'bg-[var(--admin-green-light)] text-[var(--admin-green-dark)]'
          : 'bg-[var(--admin-surface-secondary)] text-[var(--admin-text-muted)]'
      }`}
    >
      {connected ? (
        <>
          <Wifi className="h-3 w-3" />
          Live
        </>
      ) : (
        <>
          <WifiOff className="h-3 w-3" />
          Sync ready
        </>
      )}
    </span>
  );
}
