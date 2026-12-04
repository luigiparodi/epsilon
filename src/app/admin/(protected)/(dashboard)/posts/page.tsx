import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminPostList } from '@/components/admin/admin-post-list';
import { PostFilters } from '@/components/admin/post-filters';
import { Container } from '@/components/container';
import { Pagination } from '@/components/pagination';
import { Alert } from '@/components/ui/alert';
import { buttonStyles } from '@/components/ui/button';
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
  eliminada?: string | string[];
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
  const deletedSlug = Array.isArray(params.eliminada)
    ? params.eliminada[0]
    : params.eliminada;

  return (
    <main id="main">
      <Container className="max-w-5xl py-14">
        <header className="pb-8">
          <p className="text-[13px] font-medium text-accent">Panel editorial</p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-4xl font-semibold tracking-tight">Entradas</h1>
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
                Todas las entradas del blog, con su estado y su última actualización.
              </p>
            </div>
            {result ? (
              <div className="flex flex-wrap items-center gap-4">
                <p className="text-[13px] text-muted tabular-nums">
                  {result.total} {result.total === 1 ? 'resultado' : 'resultados'}
                </p>
                <Link href="/admin/posts/new" className={buttonStyles({ size: 'md' })}>
                  Nueva entrada
                </Link>
              </div>
            ) : null}
          </div>
        </header>

        {deletedSlug ? (
          <div className="pb-6">
            <Alert tone="success">
              Borrador eliminado. El slug «{deletedSlug}» quedó libre.
            </Alert>
          </div>
        ) : null}

        {result === null ? (
          <div className="py-10">
            <Alert>No pudimos cargar las entradas. Intenta de nuevo en unos segundos.</Alert>
          </div>
        ) : (
          <>
            <PostFilters status={status} postType={postType} counts={result.counts} />

            {result.total === 0 ? (
              <div className="rounded-card bg-surface-raised p-8 text-sm text-muted shadow-card ring-1 ring-black/5">
                <p>
                  {hasFilters
                    ? 'No hay entradas con estos filtros.'
                    : 'Todavía no hay entradas en el blog.'}
                </p>
                {hasFilters ? (
                  <Link
                    href={adminPostsHref()}
                    className="mt-4 inline-flex text-[13px] font-medium text-accent hover:underline"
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
