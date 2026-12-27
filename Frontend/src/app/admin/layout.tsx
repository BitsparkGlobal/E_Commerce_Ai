import type { ReactNode } from 'react';
import { AdminShell } from '@/components/admin/layout/AdminShell';
import { AuraProvider } from '@/features/aura/components/AuraProvider';

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <AuraProvider>
      <AdminShell>{children}</AdminShell>
    </AuraProvider>
  );
}
