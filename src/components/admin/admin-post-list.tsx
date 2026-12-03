import Link from 'next/link';
import { formatDate, formatDateTime } from '@/lib/format';
import { POST_TYPE_LABELS } from '@/modules/content/labels';
import type { AdminPostSummary } from '@/modules/content/admin';
import { PostStatusBadge } from './post-status-badge';

const actionClass =
  'text-xs tracking-widest text-accent uppercase transition-colors hover:text-accent-strong';

export function AdminPostList({
  posts,
  timeZone,
}: {
  posts: AdminPostSummary[];
  timeZone: string;
}) {
  return (
    <ul className="border-t border-line">
      {posts.map((post) => (
        <li
          key={post.id}
          className="grid gap-4 border-b border-line py-6 sm:grid-cols-[1fr_auto] sm:gap-8"
        >
          <div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted">
              <PostStatusBadge status={post.status} />
              <span className="tracking-widest text-accent uppercase">
                {POST_TYPE_LABELS[post.postType]}
              </span>
              <span>Actualizada {formatDate(post.updatedAt, timeZone)}</span>
              {post.publishedAt &&
              (post.status === 'published' || post.status === 'scheduled') ? (
                <span>
                  {post.status === 'scheduled' ? 'Programada para' : 'Publicada'}{' '}
                  {formatDateTime(post.publishedAt, timeZone)}
                </span>
              ) : null}
            </div>

            <h2 className="mt-2.5 text-xl tracking-tight text-balance">
              <Link
                href={`/admin/posts/${post.id}/edit`}
                className="transition-colors hover:text-accent"
              >
                {post.title}
              </Link>
            </h2>
            <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-muted">
              {post.excerpt}
            </p>
            <p className="mt-1.5 text-xs text-muted">/blog/{post.slug}</p>
          </div>

          <div className="flex items-start gap-5 sm:flex-col sm:items-end sm:gap-2">
            <Link href={`/admin/posts/${post.id}/edit`} className={actionClass}>
              Abrir
            </Link>
            {post.status === 'published' ? (
              <Link
                href={`/blog/${post.slug}`}
                target="_blank"
                rel="noreferrer"
                className={actionClass}
              >
                Ver
              </Link>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
