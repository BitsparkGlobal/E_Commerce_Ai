'use client';

import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  ChevronRight,
  PanelLeft,
  PanelLeftClose,
  Search,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  findActiveNavigation,
  getVisibleNavigation,
  NAV_SECTIONS,
  SIDEBAR_FOOTER_LINKS,
  type NavItem,
} from '@/config/admin/navigation';
import { ADMIN_MOTION_EASE, ADMIN_MOTION_PRESETS } from '@/config/motion';
import type {
  AdminBootstrapData,
  AdminRecentModuleItem,
  SidebarMode,
} from '@/features/admin/api/admin.api';
import { cn } from '@/lib/utils';

interface AdminSidebarProps {
  mode: SidebarMode;
  mobileOpen: boolean;
  admin: AdminBootstrapData['admin'];
  permissions: readonly string[];
  favorites?: readonly string[];
  recent?: readonly AdminRecentModuleItem[];
  onSetMode: (mode: SidebarMode) => void;
  onToggleFavorite?: (moduleId: string) => void;
  onCloseMobile: () => void;
}

function CollapsedFlyout({
  item,
  active,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  const [open, setOpen] = useState(false);

  return (
    <div
      className="relative flex justify-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <Link
        href={item.href}
        onClick={onNavigate}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-label={item.label}
        aria-current={active ? 'page' : undefined}
        title={item.label}
        className={cn(
          'flex h-10 w-10 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202024]/30',
          active
            ? 'bg-[#202024] text-white shadow-[0_4px_12px_-4px_rgba(32,32,36,0.45)]'
            : 'text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-secondary)] hover:text-[var(--admin-text-primary)]',
        )}
      >
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
      </Link>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -4 }}
            transition={{ duration: 0.14 }}
            role="menu"
            className="fixed left-[96px] z-50 w-52 rounded-2xl border border-[var(--admin-border)] bg-white p-1.5 shadow-[var(--admin-shadow-dropdown)]"
            style={{ marginTop: '-4px' }}
          >
            <div className="border-b border-[var(--admin-divider)] px-2.5 py-1.5 text-[12.5px] font-semibold text-[var(--admin-text-primary)]">
              {item.label}
            </div>
            {item.children.length > 0 ? (
              <div className="mt-1 max-h-64 space-y-0.5 overflow-y-auto">
                {item.children.map((child) => (
                  <Link
                    key={child.id}
                    href={child.href}
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      onNavigate?.();
                    }}
                    className="block rounded-lg px-2.5 py-1.5 text-[12.5px] text-[var(--admin-text-secondary)] transition hover:bg-[var(--admin-surface-secondary)] hover:text-[var(--admin-text-primary)]"
                  >
                    {child.label}
                  </Link>
                ))}
              </div>
            ) : null}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SidebarContent({
  compact,
  admin,
  permissions,
  onSetMode,
  onNavigate,
}: {
  compact: boolean;
  admin: AdminBootstrapData['admin'];
  permissions: readonly string[];
  onSetMode?: (mode: SidebarMode) => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const [search, setSearch] = useState('');

  const visibleItems = useMemo(
    () => getVisibleNavigation(permissions),
    [permissions],
  );
  const activeMatch = useMemo(
    () => findActiveNavigation(pathname),
    [pathname],
  );

  // Single-expanded-parent accordion defaulting to the active route's parent
  const [expandedOverride, setExpandedOverride] = useState<{
    pathname: string;
    id: string | null;
  } | null>(null);
  const expandedId =
    expandedOverride && expandedOverride.pathname === pathname
      ? expandedOverride.id
      : (activeMatch.item?.id ?? null);
  const setExpandedId = (updater: (prev: string | null) => string | null) => {
    setExpandedOverride({ pathname, id: updater(expandedId) });
  };

  const q = search.trim().toLowerCase();
  const filteredItems = useMemo(() => {
    if (!q) return visibleItems;
    return visibleItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.toLowerCase().includes(q)) ||
        item.children.some(
          (c) =>
            c.label.toLowerCase().includes(q) ||
            c.keywords?.some((k) => k.toLowerCase().includes(q)),
        ),
    );
  }, [visibleItems, q]);

  const initials = `${admin.firstName?.[0] ?? 'A'}${admin.lastName?.[0] ?? ''}`.toUpperCase();

  return (
    <div className="flex h-full flex-col">
      {/* Clean Brand Header */}
      <div
        className={cn(
          'flex items-center border-b border-[var(--admin-divider)] px-3.5 py-3',
          compact ? 'justify-center' : 'justify-between',
        )}
      >
        {compact ? (
          <button
            type="button"
            onClick={() => onSetMode?.('expanded')}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-[#202024] text-[13px] font-semibold text-white transition hover:bg-black"
          >
            F
          </button>
        ) : (
          <>
            <Link
              href="/admin/dashboard"
              onClick={onNavigate}
              className="flex items-center gap-2.5"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#202024] text-[12px] font-semibold text-white">
                F
              </span>
              <span className="text-[14px] font-semibold tracking-[0.16em] text-[var(--admin-text-primary)]">
                FORME
              </span>
            </Link>
            {onSetMode && (
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => onSetMode('compact')}
                  aria-label="Collapse sidebar"
                  title="Collapse sidebar"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[var(--admin-text-muted)] transition hover:bg-[var(--admin-surface-secondary)] hover:text-[var(--admin-text-primary)]"
                >
                  <PanelLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onSetMode('hidden')}
                  aria-label="Hide sidebar"
                  title="Hide sidebar (Ctrl+B)"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[var(--admin-text-muted)] transition hover:bg-[var(--admin-surface-secondary)] hover:text-[var(--admin-text-primary)]"
                >
                  <PanelLeftClose className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Compact inline search */}
      {!compact && (
        <div className="px-3 pt-3 pb-1">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--admin-text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find a page…"
              aria-label="Search navigation"
              className="h-9 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)] pr-8 pl-9 text-[12.5px] leading-normal text-[var(--admin-text-primary)] outline-none transition placeholder:text-[var(--admin-text-muted)] focus:border-[#202024]/30 focus:bg-white"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[var(--admin-text-muted)] transition hover:bg-black/5 hover:text-[var(--admin-text-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Primary Scrollable Navigation */}
      <nav
        aria-label="Primary admin sidebar"
        className={cn(
          'flex-1 overflow-y-auto py-2.5',
          compact ? 'space-y-1.5 px-2' : 'space-y-3.5 px-2.5',
        )}
      >
        {NAV_SECTIONS.map((section) => {
          const items = filteredItems.filter((i) => i.section === section.key);
          if (items.length === 0) return null;

          if (compact) {
            return (
              <div key={section.key} className="space-y-1 border-b border-[var(--admin-divider)] pb-1.5 last:border-b-0">
                {items.map((item) => (
                  <CollapsedFlyout
                    key={item.id}
                    item={item}
                    active={activeMatch.item?.id === item.id}
                    onNavigate={onNavigate}
                  />
                ))}
              </div>
            );
          }

          return (
            <div key={section.key} className="space-y-0.5">
              <p className="px-2.5 pb-1 text-[10px] font-semibold tracking-[0.1em] text-[var(--admin-text-muted)] uppercase">
                {section.label}
              </p>
              {items.map((item) => {
                const Icon = item.icon;
                const isActive = activeMatch.item?.id === item.id;
                const hasChildren = item.children.length > 0;
                const isExpanded = hasChildren && (Boolean(q) || expandedId === item.id);

                return (
                  <div key={item.id}>
                    <div
                      className={cn(
                        'flex items-center rounded-xl transition-colors',
                        isActive
                          ? 'bg-[#202024] text-white shadow-[0_3px_10px_-4px_rgba(32,32,36,0.4)]'
                          : 'text-[var(--admin-text-primary)] hover:bg-[var(--admin-surface-secondary)]',
                      )}
                    >
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={isActive && !activeMatch.child ? 'page' : undefined}
                        className="flex min-w-0 flex-1 items-center gap-2.5 py-2 pr-1 pl-3 text-[13px] font-medium focus-visible:outline-none"
                      >
                        <Icon
                          className={cn(
                            'h-[16px] w-[16px] shrink-0',
                            isActive ? 'text-white' : 'text-[var(--admin-text-secondary)]',
                          )}
                          strokeWidth={1.75}
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                      {hasChildren && (
                        <button
                          type="button"
                          onClick={() => setExpandedId((prev) => (prev === item.id ? null : item.id))}
                          aria-expanded={isExpanded}
                          aria-label={`Toggle ${item.label} menu`}
                          className={cn(
                            'mr-1 cursor-pointer rounded-lg p-1 transition',
                            isActive
                              ? 'text-white/75 hover:text-white'
                              : 'text-[var(--admin-text-muted)] hover:text-[var(--admin-text-primary)]',
                          )}
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                    </div>

                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.18, ease: ADMIN_MOTION_EASE.standard }}
                          className="overflow-hidden"
                        >
                          <div className="my-1 ml-[21px] space-y-0.5 border-l border-[var(--admin-border)] pl-2.5">
                            {item.children
                              .filter(
                                (c) =>
                                  !q ||
                                  c.label.toLowerCase().includes(q) ||
                                  item.label.toLowerCase().includes(q) ||
                                  c.keywords?.some((k) => k.toLowerCase().includes(q)),
                              )
                              .map((child) => {
                                const childActive = pathname === child.href;
                                return (
                                  <Link
                                    key={child.id}
                                    href={child.href}
                                    onClick={onNavigate}
                                    aria-current={childActive ? 'page' : undefined}
                                    className={cn(
                                      'block rounded-lg px-2.5 py-1.5 text-[12.5px] transition',
                                      childActive
                                        ? 'bg-[var(--admin-surface-secondary)] font-medium text-[var(--admin-text-primary)]'
                                        : 'text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-secondary)]/70 hover:text-[var(--admin-text-primary)]',
                                    )}
                                  >
                                    {child.label}
                                  </Link>
                                );
                              })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          );
        })}

        {!compact && filteredItems.length === 0 && (
          <p className="px-3 py-6 text-center text-[12px] text-[var(--admin-text-muted)]">
            No matching pages for &ldquo;{search}&rdquo;.
          </p>
        )}
      </nav>

      {/* Fixed Minimal Footer */}
      <div className="border-t border-[var(--admin-divider)] bg-[var(--admin-surface-secondary)]/40 p-2.5">
        {compact ? (
          <div className="flex flex-col items-center gap-1">
            {SIDEBAR_FOOTER_LINKS.map((fl) => {
              const Icon = fl.icon;
              return (
                <Link
                  key={fl.id}
                  href={fl.href}
                  onClick={onNavigate}
                  title={fl.label}
                  aria-label={fl.label}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--admin-text-secondary)] transition hover:bg-white hover:text-[var(--admin-text-primary)]"
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-1">
              {SIDEBAR_FOOTER_LINKS.slice(0, 3).map((fl) => {
                const Icon = fl.icon;
                return (
                  <Link
                    key={fl.id}
                    href={fl.href}
                    onClick={onNavigate}
                    className="flex flex-col items-center gap-1 rounded-xl border border-[var(--admin-border)] bg-white px-1.5 py-2 text-[10.5px] font-medium text-[var(--admin-text-secondary)] transition hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-text-primary)]"
                  >
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span className="truncate">{fl.label}</span>
                  </Link>
                );
              })}
            </div>
            <Link
              href="/admin/profile"
              onClick={onNavigate}
              className="flex items-center gap-2.5 rounded-xl bg-white px-2.5 py-2 transition hover:bg-[var(--admin-surface-hover)]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#202024] text-[11px] font-medium text-white">
                {initials}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12px] font-medium text-[var(--admin-text-primary)]">
                  {admin.firstName} {admin.lastName}
                </div>
                <div className="truncate text-[10.5px] text-[var(--admin-text-muted)]">
                  {admin.roles.join(', ')}
                </div>
              </div>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminSidebar({
  mode,
  mobileOpen,
  admin,
  permissions,
  onSetMode,
  onCloseMobile,
}: AdminSidebarProps) {
  return (
    <>
      <AnimatePresence initial={false}>
        {mode !== 'hidden' && (
          <motion.aside
            key="admin-desktop-sidebar"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: mode === 'compact' ? 76 : 256, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: ADMIN_MOTION_EASE.standard }}
            aria-label="Admin sidebar"
            className="sticky top-[90px] hidden h-[calc(100dvh-108px)] shrink-0 overflow-hidden rounded-[22px] border border-[var(--admin-border)] bg-white shadow-[var(--admin-shadow-card)] lg:block"
          >
            <SidebarContent
              compact={mode === 'compact'}
              admin={admin}
              permissions={permissions}
              onSetMode={onSetMode}
            />
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              {...ADMIN_MOTION_PRESETS.fadeIn}
              onClick={onCloseMobile}
              className="fixed inset-0 z-40 bg-black/25 backdrop-blur-[1px] lg:hidden"
            />
            <motion.aside
              {...ADMIN_MOTION_PRESETS.drawerLeft}
              aria-label="Mobile navigation drawer"
              className="fixed top-0 bottom-0 left-0 z-50 flex w-[min(86vw,296px)] flex-col bg-white shadow-[var(--admin-shadow-modal)] lg:hidden"
            >
              <div className="flex items-center justify-between border-b border-[var(--admin-border)] px-4 py-3.5">
                <span className="text-[13px] font-semibold tracking-[0.14em] text-[var(--admin-text-primary)]">
                  FORME
                </span>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Close navigation menu"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-secondary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-hidden">
                <SidebarContent
                  compact={false}
                  admin={admin}
                  permissions={permissions}
                  onNavigate={onCloseMobile}
                />
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
