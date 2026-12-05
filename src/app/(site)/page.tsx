import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/container';
import { FeaturedPost } from '@/components/featured-post';
import { PostList } from '@/components/post-list';
import { getEnv } from '@/lib/env';
import { SITE_DESCRIPTION } from '@/lib/site';
import { getHomepagePosts } from '@/modules/content/cache';
import type { HomepagePosts } from '@/modules/content/repository';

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

async function loadHomepage(): Promise<HomepagePosts | null> {
  try {
    return await getHomepagePosts();
  } catch (error) {
    console.error('No se pudieron cargar las entradas publicadas.', error);
    return null;
  }
}

export default async function HomePage() {
  const homepage = await loadHomepage();
  const { SITE_TIMEZONE } = getEnv();
  const featured = homepage?.featured ?? null;
  const latest = homepage?.latest ?? [];

  return (
    <main id="main">
      <Container>
        <section className="pt-16 pb-12 sm:pt-24 sm:pb-16">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
            Cuaderno de ingeniería
          </p>
          <h1 className="mt-4 max-w-4xl text-display text-balance">
            Software, producto y las decisiones que los sostienen.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
            Notas sobre arquitectura, datos y el trabajo de construir productos que duren. Sin
            atajos y sin humo.
          </p>
        </section>

        {homepage === null ? (
          <section className="rounded-panel bg-surface-raised p-8 shadow-card ring-1 ring-black/[0.04] sm:p-12">
            <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
              La nota de la semana
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em]">
              Las notas no están disponibles en este momento.
            </h2>
            <p className="mt-3 max-w-xl text-muted">
              Vuelve en unos minutos. Mientras tanto, puedes conocer el proyecto.
            </p>
            <Link
              href="/about"
              className="mt-7 inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-white transition-colors hover:bg-accent-strong"
            >
              Sobre Epsilon
              <span aria-hidden>→</span>
            </Link>
          </section>
        ) : featured ? (
          <FeaturedPost
            post={featured}
            timeZone={SITE_TIMEZONE}
            explicit={homepage?.explicit ?? false}
          />
        ) : (
          <section className="rounded-panel bg-surface-raised p-8 shadow-card ring-1 ring-black/[0.04] sm:p-12">
            <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
              La primera nota
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-4xl">
              Todavía no hay notas publicadas.
            </h2>
            <p className="mt-3 max-w-xl text-muted">
              La primera está en camino. Este espacio queda reservado para la nota destacada.
            </p>
            <Link
              href="/about"
              className="mt-7 inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-white transition-colors hover:bg-accent-strong"
            >
              Conocer Epsilon
              <span aria-hidden>→</span>
            </Link>
          </section>
        )}

        <section id="escritos" className="scroll-mt-24 pt-20 pb-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
                Archivo
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
                Últimas notas
              </h2>
            </div>
            <p className="text-[13px] text-muted tabular-nums">
              {homepage?.total ?? 0} {homepage?.total === 1 ? 'nota publicada' : 'notas publicadas'}
            </p>
          </div>

          <div className="mt-8">
            {latest.length > 0 ? (
              <PostList posts={latest} timeZone={SITE_TIMEZONE} />
            ) : (
              <p className="rounded-panel bg-surface-raised px-6 py-8 text-[15px] leading-relaxed text-muted shadow-card ring-1 ring-black/[0.04]">
                {featured
                  ? 'La nota destacada es, por ahora, la única publicada. La siguiente aparece aquí en cuanto salga.'
                  : 'Todavía no hay notas para listar. La primera aparece aquí en cuanto se publique.'}
              </p>
            )}
          </div>

          <div className="mt-8">
            <Link
              href="/blog"
              className="inline-flex items-center gap-2 text-sm font-medium text-accent transition-colors hover:text-accent-strong"
            >
              Ver todas las notas
              <span aria-hidden>→</span>
            </Link>
          </div>
        </section>

        <section aria-labelledby="sobre-epsilon" className="pb-20">
          <div className="rounded-panel bg-ink px-7 py-12 text-white sm:px-12 sm:py-14">
            <p className="text-[12px] font-semibold tracking-[0.14em] text-white/60 uppercase">
              Sobre Epsilon
            </p>
            <h2
              id="sobre-epsilon"
              className="mt-3 max-w-2xl text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-4xl"
            >
              Un cuaderno sobre cómo se construyen las cosas.
            </h2>
            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/70 sm:text-base">
              Qué es este sitio, quién escribe y cómo está hecho. La historia detrás del blog,
              contada sin rodeos.
            </p>
            <Link
              href="/about"
              className="mt-7 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-ink transition-colors hover:bg-white/90"
            >
              Conocer el proyecto
              <span aria-hidden>→</span>
            </Link>
          </div>
        </section>
      </Container>
    </main>
  );
}
