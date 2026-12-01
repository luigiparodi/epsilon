'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { Container } from '@/components/container';

/**
 * Límite de error para los segmentos públicos. No muestra el mensaje técnico:
 * solo una explicación breve y una referencia interna cuando Next la provee.
 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Error no controlado en la interfaz.', error);
  }, [error]);

  return (
    <main id="main">
      <Container className="max-w-3xl">
        <section className="border-b border-line py-24 sm:py-32">
          <p className="font-mono text-xs tracking-[0.25em] text-danger uppercase">Error</p>
          <h1 className="mt-4 font-serif text-headline text-balance">Algo salió mal</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
            No pudimos completar esta página. Puedes intentarlo de nuevo o volver a la portada
            mientras lo revisamos.
          </p>
          {error.digest ? (
            <p className="mt-4 font-mono text-xs tracking-widest text-muted uppercase">
              Referencia: {error.digest}
            </p>
          ) : null}
          <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-2 font-mono text-xs tracking-widest text-accent uppercase transition-colors hover:text-accent-strong"
            >
              Intentar de nuevo
              <span aria-hidden>↻</span>
            </button>
            <Link
              href="/"
              className="inline-flex items-center gap-2 font-mono text-xs tracking-widest text-muted uppercase transition-colors hover:text-ink"
            >
              Volver a la portada
            </Link>
          </div>
        </section>
      </Container>
    </main>
  );
}
