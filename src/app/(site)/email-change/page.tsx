import type { Metadata } from 'next';
import Link from 'next/link';
import { EmailChangeConfirmForm } from '@/components/account/email-change-confirm-form';
import { Container } from '@/components/container';
import { Alert } from '@/components/ui/alert';
import { buttonStyles } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Confirmar correo',
  robots: { index: false, follow: false },
};

type SearchParams = {
  token?: string | string[];
};

export default async function EmailChangePage({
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
          <p className="text-xs tracking-[0.25em] text-accent uppercase">Cuenta</p>
          <h1 className="mt-4 text-4xl tracking-tight">
            {hasToken ? 'Confirma tu correo nuevo' : 'Enlace incompleto'}
          </h1>

          {hasToken ? (
            <>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Confirma que esta dirección te pertenece. Hasta que lo hagas, tu cuenta conserva el
                correo anterior.
              </p>
              <div className="mt-8">
                <EmailChangeConfirmForm token={token} />
              </div>
            </>
          ) : (
            <>
              <div className="mt-6">
                <Alert>
                  Falta el token del enlace. Abre el mensaje de confirmación o pide uno nuevo
                  desde tu cuenta.
                </Alert>
              </div>
              <div className="mt-6">
                <Link href="/account/email" className={buttonStyles({ variant: 'primary' })}>
                  Ir a mi cuenta
                </Link>
              </div>
            </>
          )}

          <p className="mt-8 text-xs text-muted">
            <Link href="/" className="underline underline-offset-4 hover:text-ink">
              Volver a la portada
            </Link>
            .
          </p>
        </section>
      </Container>
    </main>
  );
}
