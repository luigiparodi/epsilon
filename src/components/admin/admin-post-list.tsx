import Link from 'next/link';
import { formatDate, formatDateTime } from '@/lib/format';
import { POST_TYPE_LABELS } from '@/modules/content/labels';
import type { AdminPostSummary } from '@/modules/content/admin';
import { PostCover } from '@/components/post-cover';
import { PostStatusBadge } from './post-status-badge';

const actionClass =
  'inline-flex h-8 items-center rounded-full px-3 text-[13px] font-medium text-accent transition-colors hover:bg-accent-soft';

export function AdminPostList({
  posts,
  timeZone,
}: {
  posts: AdminPostSummary[];
  timeZone: string;
}) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-card bg-surface-raised shadow-card ring-1 ring-black/5">
      {posts.map((post) => (
        <li
          key={post.id}
          className="grid gap-4 px-5 py-5 transition-colors hover:bg-surface/70 sm:grid-cols-[5.5rem_1fr_auto] sm:gap-6 sm:px-6"
        >
          <PostCover
            src={post.coverImage}
            alt=""
            sizes="(min-width: 640px) 5.5rem, 100vw"
            className="aspect-[16/10] w-full rounded-lg ring-1 ring-black/[0.04] sm:w-[5.5rem]"
          />
          <div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[12px] text-muted">
              <PostStatusBadge status={post.status} />
              {post.featured ? (
                <span className="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-medium text-accent">
                  En portada
                </span>
              ) : null}
              <span className="font-medium text-accent">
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

            <h2 className="mt-2 text-lg font-semibold tracking-tight text-balance">
              <Link
                href={`/admin/posts/${post.id}/edit`}
                className="transition-colors hover:text-accent"
              >
                {post.title}
              </Link>
            </h2>
            <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted">
              {post.excerpt}
            </p>
            <p className="mt-1 text-xs text-muted">/blog/{post.slug}</p>
          </div>

          <div className="flex items-start gap-1 sm:flex-col sm:items-end">
            <Link href={`/admin/posts/${post.id}/edit`} className={actionClass}>
              Abrir
            </Link>
            {post.status === 'published' ? (
              <Link
                href={`/blog/${post.slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center rounded-full px-3 text-[13px] text-muted transition-colors hover:bg-line/50 hover:text-ink"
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
