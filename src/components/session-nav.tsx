'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { AuthDialogTrigger } from '@/components/auth/auth-dialog';
import { SESSION_CHANGED_EVENT } from '@/lib/session-events';
import { logout } from '@/modules/auth/logout';

interface SessionUser {
  displayName: string;
  role: 'admin' | 'member';
}

type SessionState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; user: SessionUser };

const LINK_CLASS = 'text-muted transition-colors hover:text-ink';

export function SessionNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [state, setState] = useState<SessionState>({ status: 'loading' });
  const [leaving, setLeaving] = useState(false);

  const loadSession = useCallback((signal?: AbortSignal) => {
    fetch('/api/session', { cache: 'no-store', signal })
      .then((response) => (response.ok ? response.json() : { user: null }))
      .then((data: { user: SessionUser | null }) => {
        setState(
          data.user ? { status: 'authenticated', user: data.user } : { status: 'anonymous' },
        );
      })
      .catch(() => {
        if (!signal?.aborted) {
          setState({ status: 'anonymous' });
        }
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadSession(controller.signal);

    return () => controller.abort();
  }, [loadSession, pathname]);

  // El modal autentica con una acción de servidor y avisa por este evento.
  useEffect(() => {
    const handleChange = () => loadSession();
    window.addEventListener(SESSION_CHANGED_EVENT, handleChange);

    return () => window.removeEventListener(SESSION_CHANGED_EVENT, handleChange);
  }, [loadSession]);

  async function handleLogout() {
    setLeaving(true);

    try {
      await logout();
      setState({ status: 'anonymous' });
      router.push('/');
      router.refresh();
    } catch (error) {
      console.error('No se pudo cerrar la sesión.', error);
      setLeaving(false);
    }
  }

  // Reserva el espacio mientras se consulta la sesión para evitar saltos de diseño.
  if (state.status === 'loading') {
    return <li aria-hidden className="h-4 w-14" />;
  }

  if (state.status === 'anonymous') {
    return (
      <li>
        <AuthDialogTrigger mode="login" className={LINK_CLASS}>
          Ingresar
        </AuthDialogTrigger>
      </li>
    );
  }

  const { user } = state;
  const firstName = user.displayName.split(' ')[0] || user.displayName;

  return (
    <>
      {user.role === 'admin' ? (
        <>
          <li>
            <Link href="/admin" className={LINK_CLASS}>
              Panel
            </Link>
          </li>
          <li className="hidden sm:block">
            <Link href="/admin/change-password" className={LINK_CLASS}>
              Cuenta
            </Link>
          </li>
        </>
      ) : (
        <>
          <li className="hidden sm:block">
            <span className="block max-w-28 truncate text-ink" title={user.displayName}>
              {firstName}
            </span>
          </li>
          <li>
            <Link href="/account" className={LINK_CLASS}>
              Cuenta
            </Link>
          </li>
        </>
      )}

      <li>
        <button
          type="button"
          onClick={handleLogout}
          disabled={leaving}
          className={`${LINK_CLASS} disabled:opacity-60`}
        >
          {leaving ? 'Saliendo…' : 'Salir'}
        </button>
      </li>
    </>
  );
}
