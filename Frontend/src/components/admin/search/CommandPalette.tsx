'use client';

import { Command } from 'cmdk';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo } from 'react';
import { getVisibleNavigation } from '@/config/admin/navigation';
import { ADMIN_QUICK_ACTIONS } from '@/config/admin/quick-actions';
import { hasPermission } from '@/config/admin/permissions';
import { ADMIN_MOTION_PRESETS } from '@/config/motion';

export function CommandPalette({
  open,
  onClose,
  permissions,
}: {
  open: boolean;
  onClose: () => void;
  permissions: readonly string[];
  favorites?: readonly string[];
}) {
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const navigate = (href: string) => {
    onClose();
    router.push(href);
  };

  const visibleItems = useMemo(() => getVisibleNavigation(permissions), [permissions]);
  const allowedActions = useMemo(
    () =>
      ADMIN_QUICK_ACTIONS.filter(
        (a) => a.available && hasPermission(permissions, a.requiredPermissions),
      ),
    [permissions],
  );

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]">
          <motion.div
            {...ADMIN_MOTION_PRESETS.fadeIn}
            onClick={onClose}
            className="fixed inset-0 bg-black/25 backdrop-blur-[2px]"
          />
          <motion.div
            {...ADMIN_MOTION_PRESETS.scaleIn}
            className="relative z-10 w-full max-w-[560px] overflow-hidden rounded-[20px] bg-white shadow-[var(--admin-shadow-modal)]"
          >
            <Command label="Global navigation search" className="flex flex-col">
              <div className="flex items-center gap-2.5 border-b border-[var(--admin-border)] px-4 py-3.5">
                <Search className="h-4 w-4 text-[var(--admin-text-muted)]" />
                <Command.Input
                  autoFocus
                  placeholder="Search pages, features, or quick actions…"
                  className="w-full bg-transparent text-[14px] text-[var(--admin-text-primary)] outline-none placeholder:text-[var(--admin-text-muted)]"
                />
                <kbd className="rounded-md bg-[var(--admin-surface-secondary)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--admin-text-muted)]">
                  ESC
                </kbd>
              </div>

              <Command.List className="max-h-[380px] overflow-y-auto p-2">
                <Command.Empty className="py-10 text-center text-[13px] text-[var(--admin-text-muted)]">
                  No matching pages or actions found.
                </Command.Empty>

                {allowedActions.length > 0 && (
                  <Command.Group
                    heading="Quick Actions"
                    className="px-2 py-1.5 text-[11px] font-medium text-[var(--admin-text-muted)]"
                  >
                    {allowedActions.map((a) => {
                      const Icon = a.icon;
                      return (
                        <Command.Item
                          key={a.id}
                          value={`${a.label} ${a.description}`}
                          onSelect={() => navigate(a.href)}
                          className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-[13px] text-[var(--admin-text-primary)] aria-selected:bg-[var(--admin-surface-secondary)]"
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="h-4 w-4 text-[var(--admin-text-secondary)]" />
                            <span>{a.label}</span>
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" />
                        </Command.Item>
                      );
                    })}
                  </Command.Group>
                )}

                <Command.Group
                  heading="Pages"
                  className="px-2 py-1.5 text-[11px] font-medium text-[var(--admin-text-muted)]"
                >
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Command.Item
                        key={item.id}
                        value={`${item.label} ${item.section} ${item.keywords.join(' ')}`}
                        onSelect={() => navigate(item.href)}
                        className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-[13px] text-[var(--admin-text-primary)] aria-selected:bg-[var(--admin-surface-secondary)]"
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4 text-[var(--admin-text-secondary)]" />
                          <span>{item.label}</span>
                        </span>
                        <span className="text-[11px] capitalize text-[var(--admin-text-muted)]">
                          {item.section}
                        </span>
                      </Command.Item>
                    );
                  })}
                  {visibleItems.flatMap((item) =>
                    item.children
                      .filter((c) => c.href !== item.href)
                      .map((child) => (
                        <Command.Item
                          key={child.id}
                          value={`${item.label} ${child.label} ${(child.keywords ?? []).join(' ')}`}
                          onSelect={() => navigate(child.href)}
                          className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-[13px] text-[var(--admin-text-primary)] aria-selected:bg-[var(--admin-surface-secondary)]"
                        >
                          <span className="flex items-center gap-2.5">
                            <span className="ml-6 text-[var(--admin-text-secondary)]">
                              {child.label}
                            </span>
                          </span>
                          <span className="text-[11px] text-[var(--admin-text-muted)]">
                            {item.label}
                          </span>
                        </Command.Item>
                      )),
                  )}
                </Command.Group>
              </Command.List>
            </Command>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
