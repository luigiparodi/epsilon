'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Container } from '@/components/container';
import { cx } from '@/lib/cx';
import { logout } from '@/modules/auth/logout';

const LINKS = [
  { href: '/admin', label: 'Panel', exact: true },
  { href: '/admin/posts', label: 'Entradas', exact: false },
  { href: '/admin/change-password', label: 'Cuenta', exact: false },
] as const;

function isActive(pathname: string, href: string, exact: boolean): boolean {
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminNav({
  displayName,
  email,
}: {
  displayName: string;
  email: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  async function handleLogout() {
    setLeaving(true);

    try {
      await logout();
      router.push('/admin/login');
      router.refresh();
    } catch (error) {
      console.error('No se pudo cerrar la sesión.', error);
      setLeaving(false);
    }
  }

  return (
    <nav aria-label="Navegación de administración" className="border-b border-line bg-surface-raised">
      <Container className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link
            href="/admin"
            className="font-mono text-xs tracking-[0.2em] text-accent uppercase"
          >
            Epsilon · Panel
          </Link>

          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {LINKS.map((link) => {
              const active = isActive(pathname, link.href, link.exact);

              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? 'page' : undefined}
                    className={cx(
                      'transition-colors',
                      active ? 'text-ink underline decoration-accent underline-offset-4' : 'text-muted hover:text-ink',
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <span className="text-muted">
            <span className="text-ink">{displayName}</span>
            <span aria-hidden className="hidden sm:inline">
              {' '}
              ·{' '}
            </span>
            <span className="hidden sm:inline">{email}</span>
          </span>
          <Link href="/" className="font-mono tracking-widest text-muted uppercase transition-colors hover:text-ink">
            Ver sitio
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={leaving}
            className="font-mono tracking-widest text-accent uppercase transition-colors hover:text-accent-strong disabled:opacity-60"
          >
            {leaving ? 'Saliendo…' : 'Salir'}
          </button>
        </div>
      </Container>
    </nav>
  );
}
