import type { Metadata } from 'next';
import Link from 'next/link';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { Container } from '@/components/container';

export const metadata: Metadata = {
  title: 'Recuperar acceso',
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return (
    <main id="main">
      <Container className="max-w-md">
        <section className="pt-20 pb-16 sm:pt-24">
          <div className="mb-7 h-px w-14 bg-accent" aria-hidden />
          <p className="text-xs tracking-[0.25em] text-accent uppercase">Acceso</p>
          <h1 className="mt-4 text-4xl tracking-tight">Recupera tu acceso</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Escribe el correo de tu cuenta y te enviaremos un enlace para crear una contraseña
            nueva. El enlace caduca en 60 minutos y solo puede usarse una vez.
          </p>

          <div className="mt-8">
            <ForgotPasswordForm />
          </div>

          <p className="mt-8 text-xs text-muted">
            ¿Ya la recordaste?{' '}
            <Link href="/account" className="underline underline-offset-4 hover:text-ink">
              Vuelve al acceso
            </Link>
            . También puedes{' '}
            <Link href="/register" className="underline underline-offset-4 hover:text-ink">
              crear una cuenta
            </Link>
            .
          </p>
        </section>
      </Container>
    </main>
  );
}
