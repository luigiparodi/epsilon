import type { Metadata } from 'next';
import Link from 'next/link';
import { ProfileForm } from '@/components/account/profile-form';
import { AuthDialogTrigger } from '@/components/auth/auth-dialog';
import { Container } from '@/components/container';
import { Alert } from '@/components/ui/alert';
import { buttonStyles } from '@/components/ui/button';
import { getEnv } from '@/lib/env';
import { formatDate } from '@/lib/format';
import { getCurrentSession } from '@/modules/auth/guard';

export const metadata: Metadata = {
  title: 'Tu cuenta',
  robots: { index: false, follow: false },
};

type SearchParams = {
  creada?: string | string[];
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const session = await getCurrentSession();
  const createdParam = Array.isArray(params.creada) ? params.creada[0] : params.creada;

  if (!session) {
    return (
      <main id="main">
        <Container className="max-w-xl py-14 sm:py-20">
          <p className="text-[13px] font-medium text-accent">Cuenta</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">Entra para participar</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            Con una cuenta puedes comentar, responder y gestionar tu perfil. También puedes crear
            una desde aquí.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <AuthDialogTrigger
              mode="login"
              className={buttonStyles({ size: 'md', variant: 'primary' })}
            >
              Ingresar
            </AuthDialogTrigger>
            <AuthDialogTrigger
              mode="register"
              className={buttonStyles({ size: 'md', variant: 'secondary' })}
            >
              Crear cuenta
            </AuthDialogTrigger>
          </div>
        </Container>
      </main>
    );
  }

  const { account } = session;
  const { SITE_TIMEZONE } = getEnv();
  const isAdmin = account.role === 'admin';

  return (
    <main id="main">
      <Container className="max-w-2xl py-14 sm:py-20">
        <p className="text-[13px] font-medium text-accent">Cuenta</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">
          Hola, {account.displayName.split(' ')[0] || account.displayName}.
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          {isAdmin
            ? 'Esta es tu cuenta de administrador. El perfil público se usa en los comentarios.'
            : 'Gestiona cómo apareces en la conversación y tu acceso.'}
        </p>

        {createdParam === '1' ? (
          <div className="mt-6">
            <Alert tone="success">Cuenta creada. Ya puedes comentar.</Alert>
          </div>
        ) : null}

        <dl className="mt-8 grid gap-3 rounded-card bg-surface-raised p-5 text-[13px] shadow-card ring-1 ring-black/[0.04] sm:grid-cols-2 sm:p-6">
          <div>
            <dt className="font-medium text-muted">Correo</dt>
            <dd className="mt-1 break-all text-ink">{account.email ?? 'Sin correo'}</dd>
          </div>
          <div>
            <dt className="font-medium text-muted">Rol</dt>
            <dd className="mt-1 text-ink">{isAdmin ? 'Administrador' : 'Miembro'}</dd>
          </div>
          <div>
            <dt className="font-medium text-muted">Desde</dt>
            <dd className="mt-1 text-ink">{formatDate(account.createdAt, SITE_TIMEZONE)}</dd>
          </div>
        </dl>

        <section className="mt-8 rounded-card bg-surface-raised p-5 shadow-card ring-1 ring-black/[0.04] sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight">Perfil público</h2>
          <p className="mt-1 mb-5 text-[13px] leading-relaxed text-muted">
            Tu nombre aparece junto a cada comentario. La biografía todavía no se muestra en el
            blog.
          </p>
          <ProfileForm displayName={account.displayName} bio={account.bio} />
        </section>

        <section className="mt-8 rounded-card bg-surface-raised p-5 shadow-card ring-1 ring-black/[0.04] sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight">Seguridad y acceso</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">
            Cambia tu contraseña, revisa las sesiones abiertas o elimina tu cuenta.
          </p>
          <ul className="mt-4 flex flex-col divide-y divide-line/70 text-[14px]">
            <li>
              <Link
                href="/account/security"
                className="flex items-center justify-between gap-4 py-3 text-ink transition-colors hover:text-accent"
              >
                Contraseña y sesiones
                <span aria-hidden className="text-muted">
                  →
                </span>
              </Link>
            </li>
            <li>
              <Link
                href="/account/delete"
                className="flex items-center justify-between gap-4 py-3 text-ink transition-colors hover:text-accent"
              >
                Eliminar mi cuenta
                <span aria-hidden className="text-muted">
                  →
                </span>
              </Link>
            </li>
          </ul>
        </section>

        {isAdmin ? (
          <p className="mt-8 text-[13px] text-muted">
            <Link href="/admin" className="font-medium text-accent hover:underline">
              Ir al panel editorial
            </Link>{' '}
            para publicar y moderar comentarios.
          </p>
        ) : null}

        <p className="mt-8 text-[13px] text-muted">
          <Link href="/blog" className="font-medium text-accent hover:underline">
            Volver a los blogs
          </Link>
        </p>
      </Container>
    </main>
  );
}
