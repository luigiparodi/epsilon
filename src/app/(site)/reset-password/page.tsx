import type { Metadata } from 'next';
import Link from 'next/link';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import { Container } from '@/components/container';
import { Alert } from '@/components/ui/alert';
import { buttonStyles } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Nueva contraseña',
  robots: { index: false, follow: false },
};

type SearchParams = {
  token?: string | string[];
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const token = Array.isArray(params.token) ? params.token[0] : params.token;
  const hasToken = typeof token === 'string' && token.length >= 20;

  return (
    <main id="main">
      <Container className="max-w-md">
        <section className="pt-20 pb-16 sm:pt-24">
          <div className="mb-7 h-px w-14 bg-accent" aria-hidden />
          <p className="text-xs tracking-[0.25em] text-accent uppercase">Acceso</p>
          <h1 className="mt-4 text-4xl tracking-tight">
            {hasToken ? 'Crea una contraseña nueva' : 'Enlace incompleto'}
          </h1>

          {hasToken ? (
            <>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Elige una contraseña que no uses en otro sitio. Al guardarla, cerraremos todas las
                sesiones abiertas de tu cuenta.
              </p>
              <div className="mt-8">
                <ResetPasswordForm token={token} />
              </div>
            </>
          ) : (
            <>
              <div className="mt-6">
                <Alert>
                  Falta el token del enlace. Abre el mensaje de recuperación o pide uno nuevo.
                </Alert>
              </div>
              <div className="mt-6">
                <Link
                  href="/forgot-password"
                  className={buttonStyles({ variant: 'primary' })}
                >
                  Pedir un enlace nuevo
                </Link>
              </div>
            </>
          )}

          <p className="mt-8 text-xs text-muted">
            <Link href="/account" className="underline underline-offset-4 hover:text-ink">
              Volver al acceso
            </Link>
            .
          </p>
        </section>
      </Container>
    </main>
  );
}
