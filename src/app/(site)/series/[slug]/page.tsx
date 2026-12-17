import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Container } from '@/components/container';
import { JsonLd } from '@/components/json-ld';
import { getEnv } from '@/lib/env';
import { formatDate } from '@/lib/format';
import { getSiteUrl } from '@/lib/site';
import { getSeriesArchive } from '@/modules/content/cache';
import { publicPath, seriesPath } from '@/modules/content/paths';
import type { SeriesArchive } from '@/modules/content/repository';
import { buildCollectionJsonLd } from '@/modules/content/seo';

export const revalidate = 60;

type PageProps = { params: Promise<{ slug: string }> };

async function loadSeriesArchive(
  slug: string,
): Promise<{ archive: SeriesArchive | null; failed: boolean }> {
  try {
    return { archive: await getSeriesArchive(slug), failed: false };
  } catch (error) {
    console.error('No se pudo cargar la serie.', error);
    return { archive: null, failed: true };
  }
}

function seriesDescription(title: string, parts: number): string {
  return `Serie ${title}: ${parts} ${parts === 1 ? 'parte publicada' : 'partes publicadas'} para leer en orden.`;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { archive, failed } = await loadSeriesArchive(slug);

  if (!archive) {
    return {
      title: failed ? 'Serie' : 'Serie no encontrada',
      robots: { index: false, follow: false },
    };
  }

  const title = `Serie: ${archive.title}`;
  const description = seriesDescription(archive.title, archive.parts.length);
  const canonical = seriesPath(archive.slug);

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

export default async function SeriesArchivePage({ params }: PageProps) {
  const { slug } = await params;
  const { archive, failed } = await loadSeriesArchive(slug);

  if (!archive) {
    if (failed) {
      return (
        <main id="main">
          <Container className="max-w-4xl">
            <header className="pt-16 pb-12 sm:pt-24 sm:pb-16">
              <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
                Serie
              </p>
              <h1 className="mt-4 text-display text-balance">Serie</h1>
            </header>
            <section className="pb-16">
              <p className="rounded-panel bg-surface-raised px-6 py-8 text-[15px] text-muted shadow-card ring-1 ring-black/[0.04]">
                Esta serie no está disponible en este momento. Vuelve en unos minutos.
              </p>
            </section>
          </Container>
        </main>
      );
    }

    notFound();
  }

  const { SITE_TIMEZONE } = getEnv();
  const { parts } = archive;
  const first = parts[0];
  const jsonLd = buildCollectionJsonLd(
    {
      name: `Serie: ${archive.title}`,
      description: seriesDescription(archive.title, parts.length),
      path: seriesPath(archive.slug),
      items: parts.map((part) => ({ name: part.title, path: publicPath(part) })),
    },
    getSiteUrl(),
  );

  return (
    <main id="main">
      <Container className="max-w-4xl">
        <header className="pt-16 pb-12 sm:pt-24 sm:pb-16">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
            Serie
          </p>
          <h1 className="mt-4 text-display text-balance">{archive.title}</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
            {parts.length} {parts.length === 1 ? 'parte publicada' : 'partes publicadas'} para leer
            en orden.
          </p>
          {first ? (
            <Link
              href={publicPath(first)}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-strong"
            >
              Empezar por la parte 1
              <span aria-hidden>→</span>
            </Link>
          ) : null}
        </header>

        <section className="pb-16">
          <ol className="overflow-hidden rounded-panel bg-surface-raised shadow-card ring-1 ring-black/[0.04]">
            {parts.map((part, index) => {
              // La numeración visible es consecutiva entre partes públicas: no
              // revela huecos donde hay borradores ni partes futuras.
              const order = index + 1;

              return (
                <li key={part.id.toString()} className="border-b border-line last:border-b-0">
                  <Link
                    href={publicPath(part)}
                    className="group grid gap-4 px-6 py-6 transition-colors hover:bg-surface sm:grid-cols-[auto_1fr_auto] sm:items-center sm:gap-6 sm:px-8 sm:py-7"
                  >
                    <span
                      aria-hidden
                      className="inline-flex size-10 items-center justify-center rounded-full bg-accent-soft text-[15px] font-semibold text-accent tabular-nums"
                    >
                      {order}
                    </span>

                    <div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
                        <span className="font-semibold tracking-[0.12em] text-accent uppercase">
                          Parte {order}
                        </span>
                        {part.publishedAt ? (
                          <time dateTime={part.publishedAt.toISOString()}>
                            {formatDate(part.publishedAt, SITE_TIMEZONE)}
                          </time>
                        ) : null}
                      </div>
                      <h2 className="mt-1 text-xl font-semibold tracking-[-0.02em] text-balance transition-colors group-hover:text-accent sm:text-[1.4rem]">
                        {part.title}
                      </h2>
                      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">
                        {part.excerpt}
                      </p>
                    </div>

                    <span
                      aria-hidden
                      className="hidden size-9 items-center justify-center rounded-full bg-surface text-[15px] text-muted transition-colors group-hover:bg-accent group-hover:text-white sm:flex"
                    >
                      →
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
        <JsonLd data={jsonLd} />
      </Container>
    </main>
  );
}
