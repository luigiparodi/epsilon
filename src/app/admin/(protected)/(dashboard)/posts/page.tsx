import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminPostList } from '@/components/admin/admin-post-list';
import { PostFilters } from '@/components/admin/post-filters';
import { Container } from '@/components/container';
import { Pagination } from '@/components/pagination';
import { Alert } from '@/components/ui/alert';
import { getDb } from '@/db/client';
import { adminPostsHref } from '@/lib/admin-posts-url';
import { getEnv } from '@/lib/env';
import {
  ADMIN_PAGE_SIZE,
  listAdminPosts,
  parseStatusFilter,
  parseTypeFilter,
  type AdminPostList as AdminPostListData,
} from '@/modules/content/admin';
import { parsePageParam } from '@/modules/content/pagination';

export const metadata: Metadata = {
  title: 'Entradas',
  robots: { index: false, follow: false },
};

type SearchParams = {
  status?: string | string[];
  type?: string | string[];
  page?: string | string[];
};

type PageProps = { searchParams: Promise<SearchParams> };

export default async function AdminPostsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const status = parseStatusFilter(params.status);
  const postType = parseTypeFilter(params.type);
  const page = parsePageParam(params.page);
  const { SITE_TIMEZONE } = getEnv();
  let result: AdminPostListData | null = null;

  try {
    result = await listAdminPosts(await getDb(), {
      status,
      postType,
      page,
      pageSize: ADMIN_PAGE_SIZE,
    });
  } catch (error) {
    console.error('No se pudo cargar el listado editorial.', error);
  }

  const hasFilters = status !== 'all' || postType !== 'all';

  return (
    <main id="main">
      <Container className="max-w-5xl py-12">
        <header className="border-b border-line pb-8">
          <p className="text-xs tracking-[0.25em] text-accent uppercase">
            Panel editorial
          </p>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl tracking-tight">Entradas</h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
                Todas las entradas del blog, con su estado y su última actualización.
              </p>
            </div>
            {result ? (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                <p className="text-xs tracking-widest text-muted uppercase">
                  {result.total} {result.total === 1 ? 'resultado' : 'resultados'}
                </p>
                <Link
                  href="/admin/posts/new"
                  className="inline-flex h-10 items-center rounded-sm bg-ink px-4 text-xs font-medium tracking-widest text-surface uppercase transition-colors hover:bg-accent-strong"
                >
                  Nueva entrada
                </Link>
              </div>
            ) : null}
          </div>
        </header>

        {result === null ? (
          <div className="py-10">
            <Alert>No pudimos cargar las entradas. Intenta de nuevo en unos segundos.</Alert>
          </div>
        ) : (
          <>
            <PostFilters status={status} postType={postType} counts={result.counts} />

            {result.total === 0 ? (
              <div className="border-y border-line py-10 text-sm text-muted">
                <p>
                  {hasFilters
                    ? 'No hay entradas con estos filtros.'
                    : 'Todavía no hay entradas en el blog.'}
                </p>
                {hasFilters ? (
                  <Link
                    href={adminPostsHref()}
                    className="mt-4 inline-block text-xs tracking-widest text-accent uppercase transition-colors hover:text-accent-strong"
                  >
                    Ver todas las entradas
                  </Link>
                ) : (
                  <p className="mt-2">La primera entrada aparecerá aquí cuando la crees.</p>
                )}
              </div>
            ) : (
              <>
                <AdminPostList posts={result.items} timeZone={SITE_TIMEZONE} />
                <Pagination
                  page={result.page}
                  totalPages={result.totalPages}
                  hrefForPage={(target) =>
                    adminPostsHref({ status, type: postType, page: target })
                  }
                />
              </>
            )}
          </>
        )}
      </Container>
    </main>
  );
}
