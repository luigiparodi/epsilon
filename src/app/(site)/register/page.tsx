import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/container';
import { RegisterForm } from './register-form';

export const metadata: Metadata = {
  title: 'Crear cuenta',
  robots: { index: false, follow: false },
};

export default function RegisterPage() {
  return (
    <main id="main">
      <Container className="max-w-md">
        <section className="pt-20 pb-16 sm:pt-24">
          <div className="mb-7 h-px w-14 bg-accent" aria-hidden />
          <p className="font-mono text-xs tracking-[0.25em] text-accent uppercase">Registro</p>
          <h1 className="mt-4 font-serif text-4xl tracking-tight">Crear cuenta</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Una cuenta para comentar y seguir las entradas. No pedimos nada más.
          </p>

          <div className="mt-8">
            <RegisterForm />
          </div>

          <p className="mt-8 text-xs text-muted">
            ¿Ya tienes cuenta?{' '}
            <Link href="/login" className="underline underline-offset-4 hover:text-ink">
              Entra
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
