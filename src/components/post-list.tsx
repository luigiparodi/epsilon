import Link from 'next/link';
import { formatDate } from '@/lib/format';
import { POST_TYPE_LABELS } from '@/modules/content/labels';
import type { PostSummary } from '@/modules/content/repository';
import { PostCover } from './post-cover';

export function PostList({
  posts,
  timeZone,
  titleLevel = 3,
  preloadFirst = false,
}: {
  posts: PostSummary[];
  timeZone: string;
  titleLevel?: 2 | 3;
  /** Precarga la portada de la primera entrada, candidata a LCP del archivo. */
  preloadFirst?: boolean;
}) {
  const Heading = titleLevel === 2 ? 'h2' : 'h3';

  return (
    <ul className="overflow-hidden rounded-panel bg-surface-raised shadow-card ring-1 ring-black/[0.04]">
      {posts.map((post, index) => (
        <li key={post.id.toString()} className="border-b border-line last:border-b-0">
          <Link
            href={`/blog/${post.slug}`}
            className="group grid gap-5 px-6 py-6 transition-colors hover:bg-surface sm:grid-cols-[10rem_1fr_auto] sm:items-center sm:gap-8 sm:px-8 sm:py-7"
          >
            <div className="flex flex-col gap-3">
              <PostCover
                src={post.coverImage}
                alt=""
                sizes="(min-width: 640px) 10rem, 100vw"
                preload={preloadFirst && index === 0}
                unoptimized
                className="aspect-[16/10] w-full rounded-[0.9rem] ring-1 ring-black/[0.04] sm:w-40"
              />
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
                {post.publishedAt ? (
                  <time dateTime={post.publishedAt.toISOString()}>
                    {formatDate(post.publishedAt, timeZone)}
                  </time>
                ) : null}
                <span className="tracking-[0.12em] text-accent uppercase">
                  {POST_TYPE_LABELS[post.postType]}
                </span>
                {post.featured ? (
                  <span className="inline-flex w-fit items-center rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] text-accent uppercase">
                    Destacada
                  </span>
                ) : null}
              </div>
            </div>

            <div>
              <Heading className="text-xl font-semibold tracking-[-0.02em] text-balance transition-colors group-hover:text-accent sm:text-[1.4rem]">
                {post.title}
              </Heading>
              <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted">
                {post.excerpt}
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
      ))}
    </ul>
  );
}
