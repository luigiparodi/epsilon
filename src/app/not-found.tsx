import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/container';

export const metadata: Metadata = {
  title: 'Página no encontrada',
  robots: { index: false, follow: false },
};

const primaryLink =
  'inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-white transition-colors hover:bg-accent-strong';
const secondaryLink =
  'inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-medium text-ink transition-colors hover:bg-line/50';

export default function NotFound() {
  return (
    <main id="main">
      <Container className="max-w-3xl">
        <section className="py-24 sm:py-32">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
            Error 404
          </p>
          <h1 className="mt-4 text-display text-balance">Esta página no existe</h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
            Puede que el enlace esté mal escrito o que la entrada haya cambiado de dirección. El
            archivo sigue disponible.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Link href="/blog" className={primaryLink}>
              Ver todos los escritos
              <span aria-hidden>→</span>
            </Link>
            <Link href="/" className={secondaryLink}>
              Volver a la portada
            </Link>
          </div>
        </section>
      </Container>
    </main>
  );
}
