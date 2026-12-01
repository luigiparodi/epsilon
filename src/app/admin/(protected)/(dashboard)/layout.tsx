import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { requireAdmin } from '@/modules/auth/guard';

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const { account } = await requireAdmin();

  if (account.mustChangePassword) {
    redirect('/admin/change-password');
  }

  return <>{children}</>;
}
