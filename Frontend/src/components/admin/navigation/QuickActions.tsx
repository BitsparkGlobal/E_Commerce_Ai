'use client';

import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ADMIN_QUICK_ACTIONS } from '@/config/admin/quick-actions';
import { hasPermission } from '@/config/admin/permissions';
import { cn } from '@/lib/utils';

export function QuickActions({
  permissions,
  label = 'Create',
}: {
  permissions: readonly string[];
  label?: string;
}) {
  const router = useRouter();
  const visible = ADMIN_QUICK_ACTIONS.filter((a) =>
    hasPermission(permissions, a.requiredPermissions),
  );

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="inline-flex h-[42px] cursor-pointer items-center gap-2 rounded-full bg-[#202024] px-5 text-[13.5px] font-medium text-white shadow-[0_4px_12px_-4px_rgba(23,23,25,0.35)] transition hover:bg-[#101012] active:scale-[0.985]"
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
          <span>{label}</span>
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 w-72 rounded-[18px] bg-white p-2 shadow-[var(--admin-shadow-dropdown)]"
        >
          <div className="px-3 py-1.5 text-[11px] font-medium text-[var(--admin-text-muted)]">
            Quick actions
          </div>
          {visible.map((action) => {
            const Icon = action.icon;
            return (
              <DropdownMenu.Item
                key={action.id}
                disabled={!action.available}
                onSelect={() => {
                  if (action.available) router.push(action.href);
                }}
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 outline-none transition',
                  action.available
                    ? 'hover:bg-[var(--admin-surface-secondary)]'
                    : 'cursor-not-allowed opacity-50',
                )}
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--admin-surface-secondary)] text-[var(--admin-text-primary)]">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium text-[var(--admin-text-primary)]">
                    {action.label}
                  </div>
                  <div className="text-[11.5px] text-[var(--admin-text-muted)]">
                    {action.available ? action.description : action.unavailableReason}
                  </div>
                </div>
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
