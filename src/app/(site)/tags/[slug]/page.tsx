import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Container } from '@/components/container';
import { JsonLd } from '@/components/json-ld';
import { Pagination } from '@/components/pagination';
import { PostList } from '@/components/post-list';
import { getEnv } from '@/lib/env';
import { getSiteUrl } from '@/lib/site';
import { getTagArchive } from '@/modules/content/cache';
import { TAG_PAGE_SIZE, parsePageParam } from '@/modules/content/pagination';
import { publicPath, tagPath } from '@/modules/content/paths';
import type { TagArchive } from '@/modules/content/repository';
import { buildCollectionJsonLd } from '@/modules/content/seo';

export const revalidate = 60;

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
};

async function loadTagArchive(
  slug: string,
  page: number,
): Promise<{ archive: TagArchive | null; failed: boolean }> {
  try {
    return { archive: await getTagArchive(slug, page, TAG_PAGE_SIZE), failed: false };
  } catch (error) {
    console.error('No se pudo cargar el archivo de la etiqueta.', error);
    return { archive: null, failed: true };
  }
}

function canonicalPath(slug: string, page: number): string {
  return page <= 1 ? tagPath(slug) : `${tagPath(slug)}?page=${page}`;
}

function tagDescription(label: string): string {
  return `Entradas publicadas sobre ${label}: notas, análisis y casos de estudio de Epsilon.`;
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = parsePageParam((await searchParams).page);
  const { archive, failed } = await loadTagArchive(slug, page);

  if (!archive) {
    return {
      title: failed ? 'Etiqueta' : 'Etiqueta no encontrada',
      robots: { index: false, follow: false },
    };
  }

  const title =
    page === 1
      ? `Etiqueta: ${archive.label}`
      : `Etiqueta: ${archive.label} — Página ${page}`;
  const description =
    page === 1
      ? tagDescription(archive.label)
      : `Página ${page} de las entradas publicadas sobre ${archive.label}.`;
  const canonical = canonicalPath(archive.slug, page);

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

export default async function TagArchivePage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const page = parsePageParam((await searchParams).page);
  const { archive, failed } = await loadTagArchive(slug, page);

  if (!archive) {
    if (failed) {
      return (
        <main id="main">
          <Container className="max-w-4xl">
            <header className="pt-16 pb-12 sm:pt-24 sm:pb-16">
              <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
                Etiqueta
              </p>
              <h1 className="mt-4 text-display text-balance">Etiqueta</h1>
            </header>
            <section className="pb-16">
              <p className="rounded-panel bg-surface-raised px-6 py-8 text-[15px] text-muted shadow-card ring-1 ring-black/[0.04]">
                El archivo de esta etiqueta no está disponible en este momento. Vuelve en unos
                minutos.
              </p>
            </section>
          </Container>
        </main>
      );
    }

    notFound();
  }

  const { SITE_TIMEZONE } = getEnv();
  const { posts } = archive;
  const canonical = canonicalPath(archive.slug, page);
  const jsonLd = buildCollectionJsonLd(
    {
      name: `Etiqueta: ${archive.label}`,
      description: tagDescription(archive.label),
      path: canonical,
      items: posts.items.map((post) => ({ name: post.title, path: publicPath(post) })),
    },
    getSiteUrl(),
  );

  return (
    <main id="main">
      <Container className="max-w-4xl">
        <header className="pt-16 pb-12 sm:pt-24 sm:pb-16">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
            Etiqueta
          </p>
          <h1 className="mt-4 text-display text-balance">{archive.label}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
            Entradas publicadas con la etiqueta «{archive.label}».
          </p>
        </header>

        <section className="pb-16">
          {posts.total === 0 ? (
            <p className="rounded-panel bg-surface-raised px-6 py-8 text-[15px] text-muted shadow-card ring-1 ring-black/[0.04]">
              Todavía no hay entradas publicadas con esta etiqueta.
            </p>
          ) : posts.items.length === 0 ? (
            <div className="rounded-panel bg-surface-raised px-6 py-8 text-[15px] text-muted shadow-card ring-1 ring-black/[0.04]">
              <p>Esta página no tiene entradas.</p>
              <Link
                href={tagPath(archive.slug)}
                className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-accent hover:text-accent-strong"
              >
                ← Volver al inicio de la etiqueta
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-6 flex items-baseline justify-between gap-4">
                <p className="text-[13px] text-muted uppercase tabular-nums">
                  {posts.total} {posts.total === 1 ? 'entrada' : 'entradas'}
                </p>
                <Link
                  href="/blog"
                  className="text-[13px] font-medium text-accent transition-colors hover:text-accent-strong"
                >
                  Ver todo el archivo
                </Link>
              </div>

              <PostList
                posts={posts.items}
                timeZone={SITE_TIMEZONE}
                titleLevel={2}
                preloadFirst
              />
              <Pagination page={posts.page} totalPages={posts.totalPages} basePath={tagPath(archive.slug)} />
            </>
          )}
        </section>
        <JsonLd data={jsonLd} />
      </Container>
    </main>
  );
}
