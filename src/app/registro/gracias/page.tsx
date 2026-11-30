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
          <p className="font-mono text-xs tracking-[0.25em] text-accent uppercase">Listo</p>
          <h1 className="mt-4 font-serif text-4xl tracking-tight">Cuenta creada</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Tu cuenta quedó activa y la sesión ya está abierta. Cuando los comentarios estén
            disponibles, vas a poder participar con este mismo acceso.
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
