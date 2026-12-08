import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/container';

export const metadata: Metadata = {
  title: 'Cuenta creada',
  robots: { index: false, follow: false },
};

export default function RegisteredPage() {
  return (
    <main id="main">
      <Container className="max-w-md">
        <section className="pt-20 pb-16 sm:pt-24">
          <div className="mb-7 h-px w-14 bg-accent" aria-hidden />
          <p className="text-xs tracking-[0.25em] text-accent uppercase">Listo</p>
          <h1 className="mt-4 text-4xl tracking-tight">Cuenta creada</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Tu cuenta está activa y la sesión ya está abierta. Te enviamos un enlace para
            verificar tu correo; cuando lo confirmes, podrás comentar en los blogs.
          </p>

          <p className="mt-6 text-sm">
            <Link href="/account" className="font-medium text-accent hover:underline">
              Ir a mi cuenta
            </Link>
          </p>

          <p className="mt-8 text-xs text-muted">
            <Link href="/" className="underline underline-offset-4 hover:text-ink">
              Ir a la portada
            </Link>
            .
          </p>
        </section>
      </Container>
    </main>
  );
}
