'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { dashboardKeys } from '../api/dashboard.api';

export type RealtimeStatus = 'connecting' | 'connected' | 'offline';

const EVENT_COALESCE_MS = 400;

export function useDashboardRealtime(enabled = true) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<RealtimeStatus>('offline');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  useEffect(() => {
    if (!enabled) return;

    let socket: Socket | null = null;
    let coalesceTimer: number | null = null;
    let hadDisconnect = false;

    const scheduleTargetedRefresh = () => {
      if (coalesceTimer !== null) return;
      coalesceTimer = window.setTimeout(() => {
        coalesceTimer = null;
        setLastUpdated(new Date());
        void qc.invalidateQueries({ queryKey: dashboardKeys.all, refetchType: 'active' });
      }, EVENT_COALESCE_MS);
    };

    const timer = window.setTimeout(() => {
      const dedicatedWsOrigin = process.env.NEXT_PUBLIC_WS_ORIGIN?.trim() || undefined;
      socket = io(dedicatedWsOrigin ? `${dedicatedWsOrigin}/dashboard` : '/dashboard', {
        path: '/socket.io',
        withCredentials: true,
        transports: ['websocket', 'polling'],
        reconnectionAttempts: 5,
        reconnectionDelay: 2500,
      });

      const onConnect = () => {
        setStatus('connected');
        setLastUpdated(new Date());
        // Resync active dashboard queries after reconnecting from a disconnect.
        if (hadDisconnect) {
          hadDisconnect = false;
          scheduleTargetedRefresh();
        }
      };
      const onDisconnect = () => {
        hadDisconnect = true;
        setStatus('offline');
      };

      socket.on('connect', onConnect);
      socket.on('disconnect', onDisconnect);
      socket.on('connect_error', onDisconnect);
      socket.on('dashboard.updated', scheduleTargetedRefresh);
      socket.on('dashboard.metrics.updated', scheduleTargetedRefresh);
      socket.on('order.created', scheduleTargetedRefresh);
      socket.on('inventory.low', scheduleTargetedRefresh);
      socket.on('notification.created', scheduleTargetedRefresh);
    }, 100);

    return () => {
      window.clearTimeout(timer);
      if (coalesceTimer !== null) window.clearTimeout(coalesceTimer);
      if (socket) {
        socket.removeAllListeners();
        socket.disconnect();
      }
    };
  }, [enabled, qc]);

  return { status, lastUpdated };
}
