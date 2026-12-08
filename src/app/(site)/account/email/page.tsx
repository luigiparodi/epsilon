import type { Metadata } from 'next';
import Link from 'next/link';
import { EmailChangeForm } from '@/components/account/email-change-form';
import { AuthDialogTrigger } from '@/components/auth/auth-dialog';
import { Container } from '@/components/container';
import { buttonStyles } from '@/components/ui/button';
import { getDb } from '@/db/client';
import { getEnv } from '@/lib/env';
import { formatDateTime } from '@/lib/format';
import { findPendingEmailChange } from '@/modules/auth/email-change';
import { getCurrentSession } from '@/modules/auth/guard';

export const metadata: Metadata = {
  title: 'Cambiar correo',
  robots: { index: false, follow: false },
};

export default async function AccountEmailPage() {
  const session = await getCurrentSession();

  if (!session) {
    return (
      <main id="main">
        <Container className="max-w-xl py-14 sm:py-20">
          <p className="text-[13px] font-medium text-accent">Cuenta</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">Entra para continuar</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            Necesitas una sesión abierta para cambiar el correo de tu cuenta.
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

  const { account } = session;
  const pending = await findPendingEmailChange(await getDb(), account._id);
  const { SITE_TIMEZONE } = getEnv();
  const verified = account.role === 'admin' || account.emailVerifiedAt !== undefined;

  return (
    <main id="main">
      <Container className="max-w-2xl py-14 sm:py-20">
        <p className="text-[13px] font-medium text-accent">Cuenta</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">Cambiar correo</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          El correo de tu cuenta se usa para entrar y recuperar el acceso. Te pediremos confirmar
          la dirección nueva antes de aplicarla.
        </p>

        <dl className="mt-8 grid gap-3 rounded-card bg-surface-raised p-5 text-[13px] shadow-card ring-1 ring-black/[0.04] sm:grid-cols-2 sm:p-6">
          <div>
            <dt className="font-medium text-muted">Correo actual</dt>
            <dd className="mt-1 break-all text-ink">{account.email ?? 'Sin correo'}</dd>
          </div>
          <div>
            <dt className="font-medium text-muted">Estado</dt>
            <dd className="mt-1 text-ink">
              {verified ? 'Verificado' : 'Pendiente de verificación'}
            </dd>
          </div>
        </dl>

        {pending ? (
          <div className="mt-6 rounded-card border border-accent/20 bg-accent-soft/60 p-5 text-[13px] leading-relaxed text-ink-soft sm:p-6">
            Hay un cambio pendiente a <strong className="text-ink">{pending.email}</strong>. Caduca
            el {formatDateTime(pending.expiresAt, SITE_TIMEZONE)}. Si no llega el correo, pide uno
            nuevo abajo.
          </div>
        ) : null}

        <section className="mt-8 rounded-card bg-surface-raised p-5 shadow-card ring-1 ring-black/[0.04] sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight">Nueva dirección</h2>
          <p className="mt-1 mb-5 text-[13px] leading-relaxed text-muted">
            La dirección anterior recibirá un aviso cuando el cambio se confirme, pero no podrá
            revertirlo.
          </p>
          <EmailChangeForm />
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
