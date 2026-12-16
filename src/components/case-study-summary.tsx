import type { CaseStudyMetadata } from '@/db/collections';
import { CASE_STUDY_LINK_KIND_LABELS } from '@/modules/content/case-study';
import { isSafeLinkHref } from '@/modules/content/url-safety';

/**
 * Ficha de portafolio del caso: rol, año, stack, resultados y enlaces. Se omite
 * por completo si la entrada todavía no tiene datos, para no dejar un panel
 * vacío en borradores o publicaciones antiguas.
 */
export function CaseStudySummary({
  caseStudy,
  title,
}: {
  caseStudy?: CaseStudyMetadata;
  title: string;
}) {
  if (!caseStudy) {
    return null;
  }

  const hasFacts = Boolean(caseStudy.role || caseStudy.year || caseStudy.stack.length > 0);
  const links = caseStudy.links.filter((link) => isSafeLinkHref(link.url));

  if (!hasFacts && caseStudy.outcomes.length === 0 && links.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={`Ficha del caso: ${title}`}
      className="mt-8 rounded-panel border border-line bg-surface-raised p-6 shadow-card ring-1 ring-black/[0.04] sm:p-8"
    >
      {hasFacts ? (
        <dl className="grid gap-6 sm:grid-cols-3">
          {caseStudy.role ? (
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
                Rol
              </dt>
              <dd className="mt-1.5 text-[15px] font-medium">{caseStudy.role}</dd>
            </div>
          ) : null}

          {caseStudy.year ? (
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
                Año
              </dt>
              <dd className="mt-1.5 text-[15px] font-medium tabular-nums">{caseStudy.year}</dd>
            </div>
          ) : null}

          {caseStudy.stack.length > 0 ? (
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
                Stack
              </dt>
              <dd className="mt-2 flex flex-wrap gap-1.5">
                {caseStudy.stack.map((item) => (
                  <span
                    key={item}
                    className="inline-flex rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-medium text-accent"
                  >
                    {item}
                  </span>
                ))}
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {caseStudy.outcomes.length > 0 ? (
        <div className={hasFacts ? 'mt-7 border-t border-line pt-6' : undefined}>
          <h2 className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
            Resultados
          </h2>
          <dl className="mt-3 grid gap-4 sm:grid-cols-3">
            {caseStudy.outcomes.map((outcome) => (
              <div key={`${outcome.label}-${outcome.value}`}>
                <dt className="text-[13px] text-muted">{outcome.label}</dt>
                <dd className="mt-0.5 text-xl font-semibold tracking-[-0.02em] text-ink">
                  {outcome.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      {links.length > 0 ? (
        <div className="mt-7 flex flex-wrap gap-3 border-t border-line pt-6">
          {links.map((link) => (
            <a
              key={`${link.kind}-${link.url}`}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-[13px] font-medium text-accent transition-colors hover:bg-accent-soft"
            >
              {link.label}
              <span className="text-[11px] font-normal tracking-[0.08em] text-muted uppercase">
                {CASE_STUDY_LINK_KIND_LABELS[link.kind]}
              </span>
              <span aria-hidden>↗</span>
            </a>
          ))}
        </div>
      ) : null}
    </section>
  );
}
