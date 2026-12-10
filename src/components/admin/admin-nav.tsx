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
  { href: '/admin/comments', label: 'Comentarios', exact: false },
  { href: '/admin/metrics', label: 'Métricas', exact: false },
  { href: '/admin/change-password', label: 'Cuenta', exact: false },
] as const;

function isActive(pathname: string, href: string, exact: boolean): boolean {
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

const itemClass =
  'rounded-full px-3 py-1.5 text-[13px] transition-colors duration-200';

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
    <nav
      aria-label="Navegación de administración"
      className="sticky top-0 z-40 border-b border-black/5 bg-surface-raised/80 backdrop-blur-xl"
    >
      <Container className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link
            href="/admin"
            className="mr-1 rounded-full px-2 py-1 text-[15px] font-semibold tracking-tight text-ink"
          >
            Epsilon
          </Link>

          <ul className="flex flex-wrap items-center gap-1">
            {LINKS.map((link) => {
              const active = isActive(pathname, link.href, link.exact);

              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? 'page' : undefined}
                    className={cx(
                      itemClass,
                      active
                        ? 'bg-ink text-white'
                        : 'text-muted hover:bg-line/50 hover:text-ink',
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex flex-wrap items-center gap-1 text-[13px]">
          <span className="mr-1 hidden text-muted sm:inline">
            <span className="text-ink">{displayName}</span>
            <span aria-hidden className="hidden md:inline">
              {' '}
              · {email}
            </span>
          </span>
          <Link
            href="/"
            className={cx(itemClass, 'text-muted hover:bg-line/50 hover:text-ink')}
          >
            Ver sitio
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={leaving}
            className={cx(itemClass, 'font-medium text-accent hover:bg-accent-soft disabled:opacity-50')}
          >
            {leaving ? 'Saliendo…' : 'Salir'}
          </button>
        </div>
      </Container>
    </nav>
  );
}
