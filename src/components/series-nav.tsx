import Link from 'next/link';
import type { PostSeries } from '@/db/collections';
import { publicPath, seriesPath } from '@/modules/content/paths';
import type { PostSummary } from '@/modules/content/repository';

/**
 * Navegación anterior/siguiente dentro de una serie. Solo recibe las partes
 * visibles en orden; un borrador o una parte futura nunca aparece como enlace
 * ni como texto.
 */
export function SeriesNav({
  series,
  parts,
  currentPostId,
}: {
  series: PostSeries;
  /** Partes visibles ordenadas por `series.order`. */
  parts: readonly PostSummary[];
  currentPostId: string;
}) {
  const index = parts.findIndex((part) => part.id.toString() === currentPostId);

  if (index === -1) {
    return null;
  }

  const previous = index > 0 ? parts[index - 1] : undefined;
  const next = index < parts.length - 1 ? parts[index + 1] : undefined;
  const position = index + 1;

  return (
    <nav
      aria-label={`Serie ${series.title}`}
      className="mt-10 rounded-panel bg-surface-raised px-5 py-5 shadow-card ring-1 ring-black/[0.04] sm:px-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <Link
          href={seriesPath(series.slug)}
          className="text-[13px] font-semibold text-accent transition-colors hover:text-accent-strong"
        >
          Serie: {series.title}
        </Link>
        <p className="text-[12px] text-muted uppercase tabular-nums">
          Parte {position} de {parts.length}
        </p>
      </div>

      {previous || next ? (
        <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
          {previous ? (
            <Link
              href={publicPath(previous)}
              rel="prev"
              className="group rounded-card px-2 py-2 transition-colors hover:bg-surface"
            >
              <span className="block text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
                ← Parte anterior
              </span>
              <span className="mt-1 block text-[14px] font-medium text-ink group-hover:text-accent">
                {previous.title}
              </span>
            </Link>
          ) : (
            <span className="hidden sm:block" aria-hidden />
          )}

          {next ? (
            <Link
              href={publicPath(next)}
              rel="next"
              className="group rounded-card px-2 py-2 text-left transition-colors hover:bg-surface sm:text-right"
            >
              <span className="block text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
                Parte siguiente →
              </span>
              <span className="mt-1 block text-[14px] font-medium text-ink group-hover:text-accent">
                {next.title}
              </span>
            </Link>
          ) : null}
        </div>
      ) : null}
    </nav>
  );
}
