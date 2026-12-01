import Link from 'next/link';

const linkClassName =
  'inline-flex items-center gap-2 font-mono text-xs tracking-widest text-accent uppercase transition-colors hover:text-accent-strong';
const disabledClassName =
  'inline-flex items-center gap-2 font-mono text-xs tracking-widest text-line-strong uppercase';

function pageHref(basePath: string, page: number): string {
  return page <= 1 ? basePath : `${basePath}?page=${page}`;
}

export function Pagination({
  page,
  totalPages,
  basePath = '/blog',
  hrefForPage,
}: {
  page: number;
  totalPages: number;
  basePath?: string;
  hrefForPage?: (page: number) => string;
}) {
  if (totalPages <= 1) {
    return null;
  }

  const resolveHref = (target: number) =>
    hrefForPage ? hrefForPage(target) : pageHref(basePath, target);

  return (
    <nav
      aria-label="Paginación"
      className="mt-10 flex items-center justify-between gap-4 border-t border-line pt-6"
    >
      {page > 1 ? (
        <Link href={resolveHref(page - 1)} rel="prev" className={linkClassName}>
          <span aria-hidden>←</span>
          Anteriores
        </Link>
      ) : (
        <span className={disabledClassName} aria-disabled="true">
          <span aria-hidden>←</span>
          Anteriores
        </span>
      )}

      <p className="font-mono text-xs tracking-widest text-muted uppercase">
        Página {page} de {totalPages}
      </p>

      {page < totalPages ? (
        <Link href={resolveHref(page + 1)} rel="next" className={linkClassName}>
          Siguientes
          <span aria-hidden>→</span>
        </Link>
      ) : (
        <span className={disabledClassName} aria-disabled="true">
          Siguientes
          <span aria-hidden>→</span>
        </span>
      )}
    </nav>
  );
}
