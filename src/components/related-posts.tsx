import Link from 'next/link';
import { formatDate } from '@/lib/format';
import { POST_TYPE_LABELS } from '@/modules/content/labels';
import { publicPath } from '@/modules/content/paths';
import { RELATED_LIMIT } from '@/modules/content/related';
import type { PostSummary } from '@/modules/content/repository';

/** Hasta tres entradas relacionadas; el repositorio ya filtró la visibilidad. */
export function RelatedPosts({
  posts,
  timeZone,
}: {
  posts: readonly PostSummary[];
  timeZone: string;
}) {
  const items = posts.slice(0, RELATED_LIMIT);

  if (items.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="related-posts-heading" className="mt-14">
      <h2
        id="related-posts-heading"
        className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase"
      >
        Contenido relacionado
      </h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-3">
        {items.map((post) => (
          <li key={post.id.toString()}>
            <article className="h-full rounded-card bg-surface-raised shadow-card ring-1 ring-black/[0.04] transition-shadow hover:shadow-float">
              <Link href={publicPath(post)} className="group flex h-full flex-col p-5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
                  <span className="font-semibold tracking-[0.12em] text-accent uppercase">
                    {POST_TYPE_LABELS[post.postType]}
                  </span>
                  {post.publishedAt ? (
                    <>
                      <span aria-hidden>·</span>
                      <time dateTime={post.publishedAt.toISOString()}>
                        {formatDate(post.publishedAt, timeZone)}
                      </time>
                    </>
                  ) : null}
                </div>
                <h3 className="mt-2 text-[17px] leading-snug font-semibold tracking-[-0.02em] text-balance transition-colors group-hover:text-accent">
                  {post.title}
                </h3>
                <p className="mt-2 line-clamp-3 text-[14px] leading-relaxed text-muted">
                  {post.excerpt}
                </p>
              </Link>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
