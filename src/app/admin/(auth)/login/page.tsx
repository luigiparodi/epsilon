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
        <section className="py-20 sm:py-24">
          <p className="text-[13px] font-medium text-accent">Acceso</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">Entrar</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            Entra para comentar y gestionar tu cuenta.
          </p>

          <div className="mt-8 rounded-card bg-surface-raised p-6 shadow-card ring-1 ring-black/5 sm:p-8">
            <LoginForm />
            <p className="mt-4 text-center text-[12px] text-muted">
              <Link
                href="/forgot-password"
                className="text-accent underline underline-offset-4 hover:text-accent-strong"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </p>
          </div>

          <p className="mt-8 text-[13px] text-muted">
            ¿No tienes cuenta?{' '}
            <Link
              href="/register"
              className="text-accent underline underline-offset-4 hover:text-accent-strong"
            >
              Crea una
            </Link>
            . También puedes volver a{' '}
            <Link
              href="/"
              className="text-accent underline underline-offset-4 hover:text-accent-strong"
            >
              la portada
            </Link>
            .
          </p>
        </section>
      </Container>
    </main>
  );
}
