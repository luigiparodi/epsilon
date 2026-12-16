import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/container';
import { Pagination } from '@/components/pagination';
import { WorkList } from '@/components/work-list';
import { getEnv } from '@/lib/env';
import { SITE_DESCRIPTION } from '@/lib/site';
import { getVisiblePosts } from '@/modules/content/cache';
import { WORK_PAGE_SIZE, parsePageParam } from '@/modules/content/pagination';
import { WORK_POST_TYPES } from '@/modules/content/paths';
import type { PaginatedPosts } from '@/modules/content/repository';

export const revalidate = 60;

type PageProps = { searchParams: Promise<{ page?: string | string[] }> };

async function loadWork(page: number): Promise<PaginatedPosts | null> {
  try {
    return await getVisiblePosts(page, WORK_PAGE_SIZE, WORK_POST_TYPES);
  } catch (error) {
    console.error('No se pudo cargar el portafolio.', error);
    return null;
  }
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const page = parsePageParam((await searchParams).page);
  const title = page === 1 ? 'Trabajo' : `Trabajo — Página ${page}`;
  const canonical = page === 1 ? '/work' : `/work?page=${page}`;
  const description =
    page === 1
      ? `Casos de estudio con decisiones, restricciones y resultados medibles. ${SITE_DESCRIPTION}`
      : `Página ${page} del portafolio de casos de estudio.`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: 'website',
      title,
      description,
      url: canonical,
    },
    twitter: { card: 'summary', title, description },
  };
}

export default async function WorkIndexPage({ searchParams }: PageProps) {
  const page = parsePageParam((await searchParams).page);
  const posts = await loadWork(page);
  const { SITE_TIMEZONE } = getEnv();

  return (
    <main id="main">
      <Container className="max-w-5xl">
        <header className="pt-16 pb-12 sm:pt-24 sm:pb-16">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
            Portafolio
          </p>
          <h1 className="mt-4 text-display text-balance">Trabajo</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
            Casos de estudio con el contexto, las decisiones y los resultados. Menos escaparate,
            más cómo se construyó.
          </p>
        </header>

        <section className="pb-16">
          {posts === null ? (
            <p className="rounded-panel bg-surface-raised px-6 py-8 text-[15px] text-muted shadow-card ring-1 ring-black/[0.04]">
              El portafolio no está disponible en este momento. Vuelve en unos minutos.
            </p>
          ) : posts.total === 0 ? (
            <div className="rounded-panel bg-surface-raised px-6 py-8 text-[15px] text-muted shadow-card ring-1 ring-black/[0.04]">
              <p>Todavía no hay casos de estudio publicados. El primero está en camino.</p>
              <Link
                href="/"
                className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-accent hover:text-accent-strong"
              >
                ← Volver a la portada
              </Link>
            </div>
          ) : posts.items.length === 0 ? (
            <div className="rounded-panel bg-surface-raised px-6 py-8 text-[15px] text-muted shadow-card ring-1 ring-black/[0.04]">
              <p>Esta página no tiene casos de estudio.</p>
              <Link
                href="/work"
                className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-accent hover:text-accent-strong"
              >
                ← Volver al inicio del portafolio
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-6 flex items-baseline justify-between gap-4">
                <p className="text-[13px] text-muted uppercase tabular-nums">
                  {posts.total} {posts.total === 1 ? 'caso' : 'casos'}
                </p>
              </div>

              <WorkList posts={posts.items} timeZone={SITE_TIMEZONE} preloadFirst />
              <Pagination page={posts.page} totalPages={posts.totalPages} basePath="/work" />
            </>
          )}
        </section>
      </Container>
    </main>
  );
}
