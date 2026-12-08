import type { ReactNode } from 'react';
import { AdminNav } from '@/components/admin/admin-nav';
import { SkipLink } from '@/components/skip-link';
import { requireAdmin } from '@/modules/auth/guard';

export const dynamic = 'force-dynamic';

export default async function ProtectedAdminLayout({ children }: { children: ReactNode }) {
  const { account } = await requireAdmin();

  return (
    <div className="admin-theme flex min-h-dvh flex-col">
      <SkipLink />
      <AdminNav displayName={account.displayName} email={account.email ?? ''} />
      <div className="flex-1">{children}</div>
    </div>
  );
}
