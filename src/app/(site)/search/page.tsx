import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/container';
import { Pagination } from '@/components/pagination';
import { PostList } from '@/components/post-list';
import { SearchForm } from '@/components/search-form';
import { getDb } from '@/db/client';
import { getEnv } from '@/lib/env';
import { SEARCH_PAGE_SIZE, parsePageParam } from '@/modules/content/pagination';
import { SEARCH_PATH } from '@/modules/content/paths';
import { searchVisiblePosts, type PaginatedPosts } from '@/modules/content/repository';
import { SEARCH_QUERY_MAX_LENGTH, parseSearchQuery } from '@/modules/content/search-text';

// La consulta no se persiste ni se cachea: cada búsqueda se resuelve en el servidor.
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Buscar',
  description: 'Busca entradas publicadas por título, tema o contenido.',
  robots: { index: false, follow: true },
};

type PageProps = {
  searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>;
};

type SearchState =
  | { status: 'instruction' }
  | { status: 'too_long' }
  | { status: 'error' }
  | { status: 'results'; query: string; posts: PaginatedPosts };

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

async function runSearch(
  query: string,
  page: number,
): Promise<SearchState> {
  try {
    const posts = await searchVisiblePosts(await getDb(), {
      query,
      page,
      pageSize: SEARCH_PAGE_SIZE,
    });

    return { status: 'results', query, posts };
  } catch (error) {
    // No se registra la consulta: la búsqueda es privada por diseño.
    console.error('No se pudo ejecutar la búsqueda.', error);
    return { status: 'error' };
  }
}

export default async function SearchPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const rawQuery = firstParam(params.q);
  const page = parsePageParam(params.page);
  const parsed = parseSearchQuery(params.q);

  let state: SearchState;

  if (!parsed.ok) {
    state = parsed.reason === 'too_long' ? { status: 'too_long' } : { status: 'instruction' };
  } else {
    state = await runSearch(parsed.query, page);
  }

  const { SITE_TIMEZONE } = getEnv();

  return (
    <main id="main">
      <Container className="max-w-4xl">
        <header className="pt-16 pb-10 sm:pt-24 sm:pb-12">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
            Búsqueda
          </p>
          <h1 className="mt-4 text-display text-balance">Buscar</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
            Encuentra entradas publicadas por título, resumen o contenido.
          </p>
          <SearchForm
            inputId="search-page-q"
            query={state.status === 'results' ? state.query : rawQuery.slice(0, SEARCH_QUERY_MAX_LENGTH)}
            className="mt-8"
          />
        </header>

        <section className="pb-16" aria-live="polite">
          {state.status === 'instruction' ? (
            <p className="rounded-panel bg-surface-raised px-6 py-8 text-[15px] leading-relaxed text-muted shadow-card ring-1 ring-black/[0.04]">
              Escribe al menos dos caracteres para buscar por título, resumen o contenido de las
              entradas publicadas.
            </p>
          ) : null}

          {state.status === 'too_long' ? (
            <p className="rounded-panel bg-surface-raised px-6 py-8 text-[15px] leading-relaxed text-muted shadow-card ring-1 ring-black/[0.04]">
              La búsqueda admite como máximo {SEARCH_QUERY_MAX_LENGTH} caracteres. Prueba con una
              consulta más breve.
            </p>
          ) : null}

          {state.status === 'error' ? (
            <p className="rounded-panel bg-surface-raised px-6 py-8 text-[15px] leading-relaxed text-muted shadow-card ring-1 ring-black/[0.04]">
              La búsqueda no está disponible en este momento. Vuelve en unos minutos.
            </p>
          ) : null}

          {state.status === 'results' ? (
            state.posts.total === 0 ? (
              <div className="rounded-panel bg-surface-raised px-6 py-8 text-[15px] leading-relaxed text-muted shadow-card ring-1 ring-black/[0.04]">
                <p>
                  No encontramos resultados para «{state.query}». Prueba con otras palabras o
                  recorre el archivo.
                </p>
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
                  <Link
                    href="/blog"
                    className="inline-flex items-center gap-2 text-accent hover:text-accent-strong"
                  >
                    ← Explorar los blogs
                  </Link>
                  <Link
                    href="/work"
                    className="inline-flex items-center gap-2 text-accent hover:text-accent-strong"
                  >
                    ← Explorar el portafolio
                  </Link>
                </div>
              </div>
            ) : state.posts.items.length === 0 ? (
              <div className="rounded-panel bg-surface-raised px-6 py-8 text-[15px] text-muted shadow-card ring-1 ring-black/[0.04]">
                <p>Esta página no tiene resultados.</p>
                <Link
                  href={`${SEARCH_PATH}?q=${encodeURIComponent(state.query)}`}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-accent hover:text-accent-strong"
                >
                  ← Volver a la primera página de resultados
                </Link>
              </div>
            ) : (
              <>
                <div className="mb-6 flex items-baseline justify-between gap-4">
                  <p className="text-[13px] text-muted uppercase tabular-nums">
                    {state.posts.total}{' '}
                    {state.posts.total === 1 ? 'resultado' : 'resultados'} para «{state.query}»
                  </p>
                </div>

                <PostList
                  posts={state.posts.items}
                  timeZone={SITE_TIMEZONE}
                  titleLevel={2}
                  preloadFirst
                />
                <Pagination
                  page={state.posts.page}
                  totalPages={state.posts.totalPages}
                  hrefForPage={(target) =>
                    `${SEARCH_PATH}?q=${encodeURIComponent(state.query)}&page=${target}`
                  }
                />
              </>
            )
          ) : null}
        </section>
      </Container>
    </main>
  );
}
