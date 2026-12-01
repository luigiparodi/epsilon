import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/container';
import { PostList } from '@/components/post-list';
import { getDb } from '@/db/client';
import { getEnv } from '@/lib/env';
import { SITE_DESCRIPTION } from '@/lib/site';
import { listVisiblePosts, type PaginatedPosts } from '@/modules/content/repository';

export const revalidate = 60;

export const metadata: Metadata = {
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: '/',
    title: 'Epsilon',
    description: SITE_DESCRIPTION,
  },
};

async function loadPosts(): Promise<PaginatedPosts | null> {
  try {
    const db = await getDb();
    return await listVisiblePosts(db, { pageSize: 5 });
  } catch (error) {
    console.error('No se pudieron cargar las entradas publicadas.', error);
    return null;
  }
}

export default async function HomePage() {
  const posts = await loadPosts();
  const { SITE_TIMEZONE } = getEnv();

  return (
    <main id="main">
      <Container className="max-w-3xl">
        <section className="pt-20 pb-16 sm:pt-28 sm:pb-20">
          <div className="mb-7 h-px w-14 bg-accent" aria-hidden />
          <p className="font-mono text-xs tracking-[0.25em] text-accent uppercase">
            Cuaderno de ingeniería
          </p>
          <h1 className="mt-5 font-serif text-display text-balance">
            Software, producto y las decisiones que los sostienen.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
            Notas sobre arquitectura, datos y el trabajo de construir productos que duren. Sin
            atajos y sin humo.
          </p>
        </section>

        <section id="escritos" className="scroll-mt-24 border-t border-line py-14">
          <div className="mb-6 flex items-baseline justify-between gap-4">
            <h2 className="font-serif text-2xl tracking-tight">Últimas entradas</h2>
            {posts && posts.total > 0 ? (
              <p className="font-mono text-xs tracking-widest text-muted uppercase">
                {posts.total} {posts.total === 1 ? 'publicada' : 'publicadas'}
              </p>
            ) : null}
          </div>

          {posts === null ? (
            <p className="border-y border-line py-10 text-sm text-muted">
              Las entradas no están disponibles en este momento. Vuelve en unos minutos.
            </p>
          ) : posts.items.length === 0 ? (
            <p className="border-y border-line py-10 text-sm text-muted">
              Todavía no hay entradas publicadas. La primera está en camino.
            </p>
          ) : (
            <>
              <PostList posts={posts.items} timeZone={SITE_TIMEZONE} />
              <p className="mt-8">
                <Link
                  href="/blog"
                  className="font-mono text-xs tracking-widest text-accent uppercase transition-colors hover:text-accent-strong"
                >
                  Ver todas las entradas →
                </Link>
              </p>
            </>
          )}
        </section>

        <section id="sobre" className="scroll-mt-24 border-t border-line py-14">
          <h2 className="font-serif text-2xl tracking-tight">Sobre este sitio</h2>
          <div className="mt-5 flex max-w-2xl flex-col gap-4 text-[0.9375rem] leading-7 text-ink-soft">
            <p>
              Epsilon es un blog personal sobre ingeniería de software y producto. Aquí quedan las
              decisiones de arquitectura, los detalles de implementación y lo que aprendo
              construyendo.
            </p>
            <p>
              El contenido se guarda como bloques estructurados, no como HTML, y se sirve con
              Next.js desde MongoDB Atlas.
            </p>
          </div>
        </section>
      </Container>
    </main>
  );
}
