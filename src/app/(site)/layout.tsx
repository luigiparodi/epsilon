import type { ReactNode } from 'react';
import { AuthDialogHost } from '@/components/auth/auth-dialog';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { SkipLink } from '@/components/skip-link';

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SkipLink />
      <SiteHeader />
      <div className="flex-1">{children}</div>
      <SiteFooter />
      <AuthDialogHost />
    </>
  );
}
