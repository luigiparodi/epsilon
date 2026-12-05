import Link from 'next/link';
import { formatDate } from '@/lib/format';
import { SITE_AUTHOR } from '@/lib/site';
import { POST_TYPE_LABELS } from '@/modules/content/labels';
import type { PostSummary } from '@/modules/content/repository';

export function FeaturedPost({
  post,
  timeZone,
  explicit,
}: {
  post: PostSummary;
  timeZone: string;
  explicit: boolean;
}) {
  const href = `/blog/${post.slug}`;

  return (
    <article
      aria-labelledby="nota-destacada"
      className="overflow-hidden rounded-panel bg-surface-raised shadow-card ring-1 ring-black/[0.04]"
    >
      <div className="grid items-stretch gap-10 p-7 sm:p-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12 lg:p-14">
        <div className="flex flex-col justify-center">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-accent uppercase">
            {explicit ? 'La nota de la semana' : 'La última nota'}
          </p>

          <h2
            id="nota-destacada"
            className="mt-4 text-4xl font-semibold tracking-[-0.04em] text-balance sm:text-5xl lg:text-[3.6rem] lg:leading-[1.04]"
          >
            <Link href={href} className="transition-colors hover:text-accent">
              {post.title}
            </Link>
          </h2>

          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">{post.excerpt}</p>

          <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
            <span className="font-medium text-ink">{POST_TYPE_LABELS[post.postType]}</span>
            {post.publishedAt ? (
              <>
                <span aria-hidden className="text-line-strong">
                  ·
                </span>
                <time dateTime={post.publishedAt.toISOString()}>
                  {formatDate(post.publishedAt, timeZone)}
                </time>
              </>
            ) : null}
            <span aria-hidden className="text-line-strong">
              ·
            </span>
            <span>Por {SITE_AUTHOR}</span>
          </div>

          <div className="mt-8">
            <Link
              href={href}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-white transition-colors hover:bg-accent-strong"
            >
              Leer la nota
              <span aria-hidden>→</span>
            </Link>
          </div>
        </div>

        <div
          aria-hidden
          className="relative flex min-h-56 items-center justify-center overflow-hidden rounded-[1.35rem] bg-gradient-to-br from-[#e8f1fb] via-[#f1f5ff] to-[#fde9ef] lg:min-h-80"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(0,102,204,0.14),transparent_45%),radial-gradient(circle_at_75%_80%,rgba(255,55,95,0.12),transparent_45%)]" />
          <span className="relative text-[10rem] leading-none font-semibold tracking-[-0.08em] text-accent/15 select-none sm:text-[13rem]">
            ε
          </span>
          <span className="absolute bottom-5 left-6 text-[11px] font-medium tracking-[0.18em] text-ink/40 uppercase">
            Epsilon · Nota destacada
          </span>
        </div>
      </div>
    </article>
  );
}
