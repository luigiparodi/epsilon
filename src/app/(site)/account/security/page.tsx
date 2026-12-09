import type { Metadata } from 'next';
import Link from 'next/link';
import { PasswordForm } from '@/components/account/password-form';
import { SecurityActions } from '@/components/account/security-actions';
import { AuthDialogTrigger } from '@/components/auth/auth-dialog';
import { Container } from '@/components/container';
import { Alert } from '@/components/ui/alert';
import { buttonStyles } from '@/components/ui/button';
import { getDb } from '@/db/client';
import { getEnv } from '@/lib/env';
import { formatDateTime } from '@/lib/format';
import { getCurrentSession } from '@/modules/auth/guard';
import { describeUserAgent, listActiveSessions } from '@/modules/auth/sessions';
import { changePassword } from './actions';

export const metadata: Metadata = {
  title: 'Seguridad y sesiones',
  robots: { index: false, follow: false },
};

type SearchParams = {
  cambiada?: string | string[];
};

export default async function AccountSecurityPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const session = await getCurrentSession();
  const changedParam = Array.isArray(params.cambiada) ? params.cambiada[0] : params.cambiada;

  if (!session) {
    return (
      <main id="main">
        <Container className="max-w-xl py-14 sm:py-20">
          <p className="text-[13px] font-medium text-accent">Cuenta</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">Entra para continuar</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            Necesitas una sesión abierta para revisar y cerrar tus sesiones.
          </p>
          <div className="mt-7">
            <AuthDialogTrigger
              mode="login"
              className={buttonStyles({ size: 'md', variant: 'primary' })}
            >
              Ingresar
            </AuthDialogTrigger>
          </div>
        </Container>
      </main>
    );
  }

  const sessions = await listActiveSessions(await getDb(), session.account._id);
  const { SITE_TIMEZONE } = getEnv();
  const currentId = session.session._id.toString();
  const others = sessions.filter((item) => item.id !== currentId);

  return (
    <main id="main">
      <Container className="max-w-2xl py-14 sm:py-20">
        <p className="text-[13px] font-medium text-accent">Cuenta</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">Seguridad y sesiones</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          Estas son las sesiones que hoy pueden entrar a tu cuenta. Cierra las que no reconozcas.
        </p>

        {changedParam === '1' ? (
          <div className="mt-6">
            <Alert tone="success">
              Contraseña actualizada. Cerramos las demás sesiones; esta sigue abierta.
            </Alert>
          </div>
        ) : null}

        <section className="mt-8 rounded-card bg-surface-raised p-5 shadow-card ring-1 ring-black/[0.04] sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight">Cambiar contraseña</h2>
          <p className="mt-1 mb-5 text-[13px] leading-relaxed text-muted">
            Al guardar, se cierran las sesiones abiertas en otros dispositivos y esta se renueva.
          </p>
          <PasswordForm action={changePassword} />
        </section>

        <ul className="mt-8 flex flex-col gap-3">
          <li className="rounded-card bg-surface-raised p-5 shadow-card ring-1 ring-black/[0.04] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[15px] font-medium text-ink">Este dispositivo</p>
              <span className="rounded-full bg-success-soft px-3 py-1 text-[11px] font-medium text-success">
                Sesión actual
              </span>
            </div>
            <p className="mt-2 text-[13px] text-muted">
              {describeUserAgent(session.session.userAgent)} · Último uso{' '}
              {formatDateTime(session.session.lastUsedAt, SITE_TIMEZONE)}
            </p>
          </li>

          {others.map((item) => (
            <li
              key={item.id}
              className="rounded-card bg-surface-raised p-5 shadow-card ring-1 ring-black/[0.04] sm:p-6"
            >
              <p className="text-[15px] font-medium text-ink">
                {describeUserAgent(item.userAgent)}
              </p>
              <p className="mt-2 text-[13px] text-muted">
                Inició {formatDateTime(item.createdAt, SITE_TIMEZONE)} · Último uso{' '}
                {formatDateTime(item.lastUsedAt, SITE_TIMEZONE)}
              </p>
            </li>
          ))}
        </ul>

        {others.length === 0 ? (
          <p className="mt-4 text-[13px] text-muted">
            No hay otras sesiones abiertas en este momento.
          </p>
        ) : null}

        <section className="mt-8 rounded-card bg-surface-raised p-5 shadow-card ring-1 ring-black/[0.04] sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight">Cerrar sesiones</h2>
          <p className="mt-1 mb-5 text-[13px] leading-relaxed text-muted">
            Si cierras las demás, esta sesión sigue abierta. Si cierras todas, tendrás que entrar
            de nuevo.
          </p>
          <SecurityActions hasOtherSessions={others.length > 0} />
        </section>

        <p className="mt-8 text-[13px] text-muted">
          <Link href="/account" className="font-medium text-accent hover:underline">
            Volver a tu cuenta
          </Link>
        </p>
      </Container>
    </main>
  );
}
