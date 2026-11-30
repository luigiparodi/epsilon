import Link from 'next/link';
import type { ReactNode } from 'react';
import { Container } from '@/components/container';
import { requireAdmin } from '@/modules/auth/guard';
import { logout } from './actions';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { account } = await requireAdmin();

  return (
    <div>
      <div className="border-b border-line bg-surface-raised">
        <Container className="flex h-14 items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/" className="font-serif text-base tracking-tight">
              Epsilon<span className="text-accent">.</span>
            </Link>
            <span aria-hidden className="text-line-strong">
              /
            </span>
            <Link
              href="/admin"
              className="font-mono text-xs tracking-widest text-accent uppercase"
            >
              Panel
            </Link>
          </div>

          <div className="flex items-center gap-4">
            <Link
              href="/admin/cuenta"
              className="hidden text-xs text-muted transition-colors hover:text-ink sm:inline"
            >
              {account.email}
            </Link>
            <form action={logout}>
              <button
                type="submit"
                className="text-sm text-muted transition-colors hover:text-ink"
              >
                Salir
              </button>
            </form>
          </div>
        </Container>
      </div>

      {children}
    </div>
  );
}
