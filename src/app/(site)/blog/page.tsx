import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/container';
import { Pagination } from '@/components/pagination';
import { PostList } from '@/components/post-list';
import { getEnv } from '@/lib/env';
import { SITE_DESCRIPTION } from '@/lib/site';
import { BLOG_PAGE_SIZE, parsePageParam } from '@/modules/content/pagination';
import { getVisiblePosts } from '@/modules/content/cache';
import { BLOG_POST_TYPES } from '@/modules/content/paths';
import type { PaginatedPosts } from '@/modules/content/repository';

export const revalidate = 60;

type PageProps = { searchParams: Promise<{ page?: string | string[] }> };

async function loadPosts(page: number): Promise<PaginatedPosts | null> {
  try {
    return await getVisiblePosts(page, BLOG_PAGE_SIZE, BLOG_POST_TYPES);
  } catch (error) {
    console.error('No se pudo cargar el listado de entradas.', error);
    return null;
  }
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const page = parsePageParam((await searchParams).page);
  const title = page === 1 ? 'Blogs' : `Blogs — Página ${page}`;
  const canonical = page === 1 ? '/blog' : `/blog?page=${page}`;
  const description =
    page === 1
      ? `Todas las entradas publicadas. ${SITE_DESCRIPTION}`
      : `Página ${page} del archivo de entradas publicadas.`;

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

export default async function BlogIndexPage({ searchParams }: PageProps) {
  const page = parsePageParam((await searchParams).page);
  const posts = await loadPosts(page);
  const { SITE_TIMEZONE } = getEnv();

  return (
    <main id="main">
      <Container className="max-w-4xl">
        <header className="pt-16 pb-12 sm:pt-24 sm:pb-16">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
            Archivo
          </p>
          <h1 className="mt-4 text-display text-balance">Blogs</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
            Notas sobre arquitectura, datos y el trabajo de construir productos que duren.
          </p>
        </header>

        <section className="pb-16">
          {posts === null ? (
            <p className="rounded-panel bg-surface-raised px-6 py-8 text-[15px] text-muted shadow-card ring-1 ring-black/[0.04]">
              Las entradas no están disponibles en este momento. Vuelve en unos minutos.
            </p>
          ) : posts.total === 0 ? (
            <div className="rounded-panel bg-surface-raised px-6 py-8 text-[15px] text-muted shadow-card ring-1 ring-black/[0.04]">
              <p>Todavía no hay entradas publicadas. La primera está en camino.</p>
              <Link
                href="/"
                className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-accent hover:text-accent-strong"
              >
                ← Volver a la portada
              </Link>
            </div>
          ) : posts.items.length === 0 ? (
            <div className="rounded-panel bg-surface-raised px-6 py-8 text-[15px] text-muted shadow-card ring-1 ring-black/[0.04]">
              <p>Esta página no tiene entradas.</p>
              <Link
                href="/blog"
                className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-accent hover:text-accent-strong"
              >
                ← Volver al inicio del archivo
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-6 flex items-baseline justify-between gap-4">
                <p className="text-[13px] text-muted uppercase tabular-nums">
                  {posts.total} {posts.total === 1 ? 'entrada' : 'entradas'}
                </p>
              </div>

              <PostList
                posts={posts.items}
                timeZone={SITE_TIMEZONE}
                titleLevel={2}
                preloadFirst
              />
              <Pagination page={posts.page} totalPages={posts.totalPages} />
            </>
          )}
        </section>
      </Container>
    </main>
  );
}
