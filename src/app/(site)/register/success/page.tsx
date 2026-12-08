import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/container';

export const metadata: Metadata = {
  title: 'Revisa tu correo',
  robots: { index: false, follow: false },
};

export default function RegisteredPage() {
  return (
    <main id="main">
      <Container className="max-w-md">
        <section className="pt-20 pb-16 sm:pt-24">
          <div className="mb-7 h-px w-14 bg-accent" aria-hidden />
          <p className="text-xs tracking-[0.25em] text-accent uppercase">Casi listo</p>
          <h1 className="mt-4 text-4xl tracking-tight">Revisa tu correo</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Si la dirección puede registrarse, te enviamos un enlace para confirmarla. Ábrelo para
            verificar tu correo; después podrás entrar y comentar en los blogs.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Si no llega en unos minutos, revisa la carpeta de spam o vuelve a intentarlo.
          </p>

          <p className="mt-6 text-sm">
            <Link href="/account" className="font-medium text-accent hover:underline">
              Ir al acceso
            </Link>
          </p>
        </section>
      </Container>
    </main>
  );
}
