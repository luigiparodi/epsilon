import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Container } from '@/components/container';
import { getCurrentSession } from '@/modules/auth/guard';
import { LoginForm } from './login-form';

export const metadata: Metadata = {
  title: 'Entrar',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const session = await getCurrentSession().catch(() => null);

  if (session) {
    redirect(
      session.account.role === 'admin'
        ? session.account.mustChangePassword
          ? '/admin/change-password'
          : '/admin'
        : '/',
    );
  }

  return (
    <main id="main">
      <Container className="max-w-md">
        <section className="pt-20 pb-16 sm:pt-24">
          <div className="mb-7 h-px w-14 bg-accent" aria-hidden />
          <p className="font-mono text-xs tracking-[0.25em] text-accent uppercase">Acceso</p>
          <h1 className="mt-4 font-serif text-4xl tracking-tight">Entrar</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Entra para comentar y gestionar tu cuenta.
          </p>

          <div className="mt-8">
            <LoginForm />
          </div>

          <p className="mt-8 text-xs text-muted">
            ¿No tienes cuenta?{' '}
            <Link href="/register" className="underline underline-offset-4 hover:text-ink">
              Crea una
            </Link>
            . También puedes volver a{' '}
            <Link href="/" className="underline underline-offset-4 hover:text-ink">
              la portada
            </Link>
            .
          </p>
        </section>
      </Container>
    </main>
  );
}
