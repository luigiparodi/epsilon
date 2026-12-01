import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/container';
import { Pagination } from '@/components/pagination';
import { PostList } from '@/components/post-list';
import { getDb } from '@/db/client';
import { getEnv } from '@/lib/env';
import { SITE_DESCRIPTION } from '@/lib/site';
import { BLOG_PAGE_SIZE, parsePageParam } from '@/modules/content/pagination';
import { listVisiblePosts, type PaginatedPosts } from '@/modules/content/repository';

export const revalidate = 60;

type PageProps = { searchParams: Promise<{ page?: string | string[] }> };

async function loadPosts(page: number): Promise<PaginatedPosts | null> {
  try {
    const db = await getDb();
    return await listVisiblePosts(db, { page, pageSize: BLOG_PAGE_SIZE });
  } catch (error) {
    console.error('No se pudo cargar el listado de entradas.', error);
    return null;
  }
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const page = parsePageParam((await searchParams).page);
  const title = page === 1 ? 'Escritos' : `Escritos — Página ${page}`;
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
      <Container className="max-w-3xl">
        <header className="border-b border-line pt-16 pb-10 sm:pt-20">
          <p className="font-mono text-xs tracking-[0.25em] text-accent uppercase">Archivo</p>
          <h1 className="mt-4 font-serif text-headline text-balance">Escritos</h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted">
            Notas sobre arquitectura, datos y el trabajo de construir productos que duren.
          </p>
        </header>

        <section className="py-10">
          {posts === null ? (
            <p className="border-y border-line py-10 text-sm text-muted">
              Las entradas no están disponibles en este momento. Vuelve en unos minutos.
            </p>
          ) : posts.total === 0 ? (
            <div className="border-y border-line py-10 text-sm text-muted">
              <p>Todavía no hay entradas publicadas. La primera está en camino.</p>
              <Link
                href="/"
                className="mt-4 inline-block font-mono text-xs tracking-widest text-accent uppercase hover:text-accent-strong"
              >
                ← Volver a la portada
              </Link>
            </div>
          ) : posts.items.length === 0 ? (
            <div className="border-y border-line py-10 text-sm text-muted">
              <p>Esta página no tiene entradas.</p>
              <Link
                href="/blog"
                className="mt-4 inline-block font-mono text-xs tracking-widest text-accent uppercase hover:text-accent-strong"
              >
                ← Volver al inicio del archivo
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-6 flex items-baseline justify-between gap-4">
                <p className="font-mono text-xs tracking-widest text-muted uppercase">
                  {posts.total} {posts.total === 1 ? 'entrada' : 'entradas'}
                </p>
              </div>

              <PostList posts={posts.items} timeZone={SITE_TIMEZONE} titleLevel={2} />
              <Pagination page={posts.page} totalPages={posts.totalPages} />
            </>
          )}
        </section>
      </Container>
    </main>
  );
}
