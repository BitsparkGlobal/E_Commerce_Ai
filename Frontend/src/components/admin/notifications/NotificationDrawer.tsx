'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { useState } from 'react';
import { ADMIN_MOTION_PRESETS } from '@/config/motion';
import { adminApi } from '@/features/admin/api/admin.api';
import { adminQueryKeys } from '@/features/admin/api/query-keys';
import { EmptyState } from '../data-display/EmptyState';

export function NotificationDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');

  const { data: items = [], isLoading } = useQuery({
    queryKey: adminQueryKeys.notifications(filter),
    queryFn: () => adminApi.getNotifications(filter),
    enabled: open,
  });

  const markRead = async (id: string) => {
    await adminApi.markNotificationRead(id);
    void qc.invalidateQueries({ queryKey: adminQueryKeys.notifications(filter) });
    void qc.invalidateQueries({ queryKey: adminQueryKeys.bootstrap() });
  };

  const markAll = async () => {
    await adminApi.markAllNotificationsRead();
    void qc.invalidateQueries({ queryKey: adminQueryKeys.notifications(filter) });
    void qc.invalidateQueries({ queryKey: adminQueryKeys.bootstrap() });
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            {...ADMIN_MOTION_PRESETS.fadeIn}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[1px]"
          />
          <motion.aside
            {...ADMIN_MOTION_PRESETS.drawerRight}
            aria-label="Notification center"
            className="fixed top-0 right-0 bottom-0 z-50 flex w-full max-w-[380px] flex-col bg-white shadow-[var(--admin-shadow-modal)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--admin-border)] px-5 py-4">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[var(--admin-text-primary)]" />
                <h2 className="text-[15px] font-medium text-[var(--admin-text-primary)]">
                  Notifications
                </h2>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={markAll}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-medium text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-secondary)] hover:text-[var(--admin-text-primary)]"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close notifications"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-secondary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex gap-1.5 border-b border-[var(--admin-divider)] px-5 py-2.5">
              {(['all', 'unread', 'read'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[12px] font-medium capitalize transition ${
                    filter === tab
                      ? 'bg-[#202024] text-white'
                      : 'bg-[var(--admin-surface-secondary)] text-[var(--admin-text-secondary)] hover:text-[var(--admin-text-primary)]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {isLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-16 animate-pulse rounded-2xl bg-[var(--admin-surface-secondary)]"
                    />
                  ))}
                </div>
              ) : items.length === 0 ? (
                <EmptyState
                  title="All caught up"
                  description="You have no notifications matching this filter."
                  icon={<Bell className="h-5 w-5" />}
                />
              ) : (
                <div className="space-y-2">
                  {items.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        if (!n.isRead) void markRead(n.id);
                      }}
                      className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                        n.isRead
                          ? 'border-[var(--admin-divider)] bg-white'
                          : 'border-[#dce6ff] bg-[#f5f8ff]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[13px] font-medium text-[var(--admin-text-primary)]">
                          {n.title}
                        </span>
                        {!n.isRead && (
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--admin-blue)]" />
                        )}
                      </div>
                      <p className="mt-1 text-[12px] text-[var(--admin-text-secondary)]">
                        {n.message}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--admin-text-muted)]">
                        <span>{n.category}</span>
                        {n.actionUrl ? (
                          <Link
                            href={n.actionUrl}
                            onClick={onClose}
                            className="font-medium text-[var(--admin-blue-dark)] hover:underline"
                          >
                            Open →
                          </Link>
                        ) : (
                          <span>{new Date(n.createdAt).toLocaleDateString()}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
