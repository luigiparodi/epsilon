import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/container';

export const metadata: Metadata = {
  title: 'Página no encontrada',
  robots: { index: false, follow: false },
};

const primaryLink =
  'inline-flex items-center gap-2 font-mono text-xs tracking-widest text-accent uppercase transition-colors hover:text-accent-strong';
const secondaryLink =
  'inline-flex items-center gap-2 font-mono text-xs tracking-widest text-muted uppercase transition-colors hover:text-ink';

export default function NotFound() {
  return (
    <main id="main">
      <Container className="max-w-3xl">
        <section className="border-b border-line py-24 sm:py-32">
          <p className="font-mono text-xs tracking-[0.25em] text-accent uppercase">Error 404</p>
          <h1 className="mt-4 font-serif text-headline text-balance">Esta página no existe</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
            Puede que el enlace esté mal escrito o que la entrada haya cambiado de dirección. El
            archivo sigue disponible.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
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
