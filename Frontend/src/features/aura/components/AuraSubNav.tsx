'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/admin/aura', label: 'Overview' },
  { href: '/admin/aura/agents', label: 'Agents' },
  { href: '/admin/aura/knowledge', label: 'Knowledge' },
  { href: '/admin/aura/documents', label: 'Documents' },
  { href: '/admin/aura/memory', label: 'Memory' },
  { href: '/admin/aura/tools', label: 'Tools' },
  { href: '/admin/aura/models', label: 'Models' },
  { href: '/admin/aura/voice', label: 'Voice' },
  { href: '/admin/aura/automations', label: 'Automations' },
  { href: '/admin/aura/approvals', label: 'Approvals' },
  { href: '/admin/aura/activity', label: 'Activity' },
  { href: '/admin/aura/evaluations', label: 'Evaluations' },
  { href: '/admin/aura/performance', label: 'Performance' },
  { href: '/admin/aura/permissions', label: 'Permissions' },
  { href: '/admin/aura/settings', label: 'Settings' },
];

export function AuraSubNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="AURA Control Center Navigation"
      className="mb-5 flex gap-1.5 overflow-x-auto pb-1"
    >
      {TABS.map((t) => {
        const active = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-medium transition ${
              active
                ? 'bg-[#202024] text-white'
                : 'border border-black/8 bg-white text-[#475569] hover:bg-[#f8fafc] hover:text-[#17171a]'
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
