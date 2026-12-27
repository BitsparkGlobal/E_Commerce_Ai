'use client';

import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  KeyRound,
  LogOut,
  MonitorSmartphone,
  ShieldCheck,
  SlidersHorizontal,
  User,
} from 'lucide-react';
import Link from 'next/link';
import type { AdminBootstrapData } from '@/features/admin/api/admin.api';

export function UserDropdown({
  admin,
  organizationName,
  onLogout,
}: {
  admin: AdminBootstrapData['admin'];
  organizationName?: string;
  onLogout: () => void;
}) {
  const initials = `${admin.firstName?.[0] ?? 'A'}${admin.lastName?.[0] ?? ''}`.toUpperCase();

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label="Administrator profile menu"
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#202024] text-[13px] font-medium text-white ring-2 ring-white transition hover:bg-[#101012]"
        >
          {initials}
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 w-64 rounded-[18px] bg-white p-2 shadow-[var(--admin-shadow-dropdown)]"
        >
          <div className="border-b border-[var(--admin-divider)] px-3 py-2.5">
            <div className="text-[13.5px] font-medium text-[var(--admin-text-primary)]">
              {admin.firstName} {admin.lastName}
            </div>
            <div className="truncate text-[12px] text-[var(--admin-text-secondary)]">
              {admin.email}
            </div>
            <div className="mt-1.5 flex items-center gap-1.5">
              <span className="rounded-full bg-[#202024] px-2 py-0.5 text-[10px] font-medium text-white">
                {admin.roles.join(', ')}
              </span>
              {organizationName && (
                <span className="truncate text-[11px] text-[var(--admin-text-muted)]">
                  {organizationName}
                </span>
              )}
            </div>
          </div>

          <div className="py-1">
            {[
              { href: '/admin/profile', icon: User, label: 'My profile' },
              { href: '/admin/security', icon: ShieldCheck, label: 'Account security' },
              { href: '/account/sessions', icon: MonitorSmartphone, label: 'Active sessions' },
              { href: '/account/change-password', icon: KeyRound, label: 'Change password' },
              { href: '/admin/settings', icon: SlidersHorizontal, label: 'Preferences' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <DropdownMenu.Item key={item.href} asChild>
                  <Link
                    href={item.href}
                    className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] text-[var(--admin-text-primary)] outline-none hover:bg-[var(--admin-surface-secondary)]"
                  >
                    <Icon className="h-4 w-4 text-[var(--admin-text-secondary)]" />
                    <span>{item.label}</span>
                  </Link>
                </DropdownMenu.Item>
              );
            })}
          </div>

          <div className="border-t border-[var(--admin-divider)] pt-1">
            <DropdownMenu.Item
              onSelect={onLogout}
              className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-[var(--admin-red-dark)] outline-none hover:bg-[var(--admin-red-light)]"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </DropdownMenu.Item>
          </div>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
