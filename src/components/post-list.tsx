import Link from 'next/link';
import { formatDate } from '@/lib/format';
import { POST_TYPE_LABELS } from '@/modules/content/labels';
import type { PostSummary } from '@/modules/content/repository';

export function PostList({
  posts,
  timeZone,
  titleLevel = 3,
}: {
  posts: PostSummary[];
  timeZone: string;
  titleLevel?: 2 | 3;
}) {
  const Heading = titleLevel === 2 ? 'h2' : 'h3';

  return (
    <ul className="border-t border-line">
      {posts.map((post) => (
        <li key={post.id.toString()} className="border-b border-line">
          <Link
            href={`/blog/${post.slug}`}
            className="group grid gap-2 py-7 sm:grid-cols-[8.5rem_1fr] sm:gap-10"
          >
            <div className="flex items-center gap-3 text-xs text-muted sm:flex-col sm:items-start sm:gap-1">
              {post.publishedAt ? (
                <time dateTime={post.publishedAt.toISOString()}>
                  {formatDate(post.publishedAt, timeZone)}
                </time>
              ) : null}
              <span className="font-mono tracking-widest text-accent uppercase">
                {POST_TYPE_LABELS[post.postType]}
              </span>
            </div>

            <div>
              <Heading className="font-serif text-xl tracking-tight text-balance transition-colors group-hover:text-accent sm:text-2xl">
                {post.title}
              </Heading>
              <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-muted">
                {post.excerpt}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
