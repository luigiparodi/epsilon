import Link from 'next/link';
import { formatDate } from '@/lib/format';
import type { PostSummary } from '@/modules/content/repository';
import { PostCover } from './post-cover';

/**
 * Tarjetas del portafolio. Cada caso muestra portada, año o fecha, resumen,
 * stack y su primer resultado medible; el resto vive en el detalle.
 */
export function WorkList({
  posts,
  timeZone,
  preloadFirst = false,
}: {
  posts: PostSummary[];
  timeZone: string;
  /** Precarga la portada del primer caso, candidata a LCP de `/work`. */
  preloadFirst?: boolean;
}) {
  return (
    <ul className="grid gap-6 sm:grid-cols-2">
      {posts.map((post, index) => {
        const outcome = post.caseStudy?.outcomes[0];

        return (
          <li key={post.id.toString()} className="h-full">
            <Link
              href={`/work/${post.slug}`}
              className="group flex h-full flex-col overflow-hidden rounded-panel bg-surface-raised shadow-card ring-1 ring-black/[0.04] transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-lg"
            >
              <PostCover
                src={post.coverImage}
                alt=""
                preload={preloadFirst && index === 0}
                className="aspect-[16/9] w-full"
              />

              <div className="flex flex-1 flex-col p-6">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
                  {post.caseStudy?.year ? (
                    <span className="tabular-nums">{post.caseStudy.year}</span>
                  ) : null}
                  {post.publishedAt ? (
                    <time dateTime={post.publishedAt.toISOString()}>
                      {formatDate(post.publishedAt, timeZone)}
                    </time>
                  ) : null}
                  {post.featured ? (
                    <span className="inline-flex w-fit items-center rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] text-accent uppercase">
                      Destacado
                    </span>
                  ) : null}
                </div>

                <h2 className="mt-3 text-xl font-semibold tracking-[-0.02em] text-balance transition-colors group-hover:text-accent sm:text-[1.4rem]">
                  {post.title}
                </h2>

                <p className="mt-2 text-[15px] leading-relaxed text-muted">{post.excerpt}</p>

                {post.caseStudy && post.caseStudy.stack.length > 0 ? (
                  <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Stack">
                    {post.caseStudy.stack.slice(0, 5).map((item) => (
                      <li
                        key={item}
                        className="rounded-full bg-surface px-2.5 py-1 text-[11px] font-medium text-muted"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                ) : null}

                {outcome ? (
                  <div className="mt-auto flex items-baseline justify-between gap-4 border-t border-line pt-4">
                    <span className="text-[12px] text-muted">{outcome.label}</span>
                    <span className="text-[15px] font-semibold text-ink">{outcome.value}</span>
                  </div>
                ) : null}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
