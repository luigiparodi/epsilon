import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminPageHeader } from '@/components/admin/page-header';
import { Container } from '@/components/container';
import { getCollections } from '@/db/collections';
import { getDb } from '@/db/client';
import { getEnv } from '@/lib/env';
import { formatDateTime } from '@/lib/format';
import { requireAdmin } from '@/modules/auth/guard';
import {
  listAdminComments,
  type AdminCommentFilter,
} from '@/modules/comments/repository';
import { moderateCommentAction } from './actions';

export const metadata: Metadata = {
  title: 'Comentarios',
  robots: { index: false, follow: false },
};

type SearchParams = { estado?: string | string[] };

const FILTERS: { value: AdminCommentFilter; label: string }[] = [
  { value: 'visible', label: 'Visibles' },
  { value: 'hidden', label: 'Ocultos' },
  { value: 'deleted', label: 'Eliminados' },
  { value: 'all', label: 'Todos' },
];

const STATUS_LABELS = {
  visible: 'Visible',
  hidden: 'Oculto',
  deleted: 'Eliminado',
} as const;

function parseFilter(value: string | string[] | undefined): AdminCommentFilter {
  const raw = Array.isArray(value) ? value[0] : value;
  return FILTERS.some((filter) => filter.value === raw)
    ? (raw as AdminCommentFilter)
    : 'visible';
}

const actionClass =
  'inline-flex h-8 items-center rounded-full px-3 text-[12px] font-medium transition-colors';
const primaryAction = `${actionClass} bg-ink text-white hover:bg-ink-soft`;
const secondaryAction = `${actionClass} bg-line/60 text-ink hover:bg-line`;
const dangerAction = `${actionClass} bg-danger-soft text-danger hover:bg-danger hover:text-white`;

export default async function AdminCommentsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const filter = parseFilter(params.estado);
  const db = await getDb();
  const { comments } = getCollections(db);
  const { SITE_TIMEZONE } = getEnv();

  const [items, visible, hidden, deleted] = await Promise.all([
    listAdminComments(db, { status: filter }),
    comments.countDocuments({ status: 'visible' }),
    comments.countDocuments({ status: 'hidden' }),
    comments.countDocuments({ status: 'deleted' }),
  ]);

  const counts: Record<AdminCommentFilter, number> = {
    visible,
    hidden,
    deleted,
    all: visible + hidden + deleted,
  };

  return (
    <main id="main">
      <Container className="py-12 lg:py-14">
        <AdminPageHeader
          title="Comentarios"
          description="Revisa la conversación del blog. Ocultar un comentario lo retira del sitio sin borrar su contenido; eliminarlo deja el marcador que conserva las respuestas."
        />

        <nav aria-label="Filtrar comentarios" className="mb-6">
          <ul className="inline-flex flex-wrap items-center gap-1 rounded-full bg-line/40 p-1">
            {FILTERS.map((item) => {
              const active = filter === item.value;

              return (
                <li key={item.value}>
                  <Link
                    href={`/admin/comments?estado=${item.value}`}
                    aria-current={active ? 'page' : undefined}
                    className={
                      active
                        ? 'inline-flex items-center gap-1.5 rounded-full bg-surface-raised px-3.5 py-1.5 text-[13px] text-ink shadow-sm'
                        : 'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] text-muted transition-colors hover:text-ink'
                    }
                  >
                    {item.label}
                    <span className="text-[11px] tabular-nums opacity-60">
                      {counts[item.value]}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {items.length === 0 ? (
          <div className="rounded-card bg-surface-raised p-8 text-sm text-muted shadow-card ring-1 ring-black/5">
            No hay comentarios en este estado.
          </div>
        ) : (
          <ul className="space-y-4">
            {items.map((comment) => (
              <li
                key={comment.id}
                className="rounded-card bg-surface-raised p-5 shadow-card ring-1 ring-black/5 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[12px]">
                      <span
                        className={
                          comment.status === 'visible'
                            ? 'rounded-full bg-success-soft px-2.5 py-1 font-medium text-success'
                            : comment.status === 'hidden'
                              ? 'rounded-full bg-warning-soft px-2.5 py-1 font-medium text-warning'
                              : 'rounded-full bg-line/60 px-2.5 py-1 font-medium text-muted'
                        }
                      >
                        {STATUS_LABELS[comment.status]}
                      </span>
                      {comment.depth === 1 ? (
                        <span className="rounded-full bg-accent-soft px-2.5 py-1 font-medium text-accent">
                          Respuesta
                        </span>
                      ) : null}
                      <span className="text-muted">
                        {formatDateTime(comment.createdAt, SITE_TIMEZONE)}
                      </span>
                    </div>
                    <p className="mt-2 text-[13px] text-muted">
                      <span className="font-medium text-ink">{comment.authorName}</span>
                      {comment.authorEmail ? (
                        <span className="hidden sm:inline"> · {comment.authorEmail}</span>
                      ) : null}{' '}
                      en{' '}
                      {comment.postSlug ? (
                        <Link
                          href={`/blog/${comment.postSlug}#comment-${comment.id}`}
                          className="text-accent hover:underline"
                          target="_blank"
                          rel="noreferrer"
                        >
                          {comment.postTitle}
                        </Link>
                      ) : (
                        comment.postTitle
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {comment.status === 'visible' ? (
                      <form action={moderateCommentAction}>
                        <input type="hidden" name="commentId" value={comment.id} />
                        <input type="hidden" name="action" value="hide" />
                        <button type="submit" className={secondaryAction}>
                          Ocultar
                        </button>
                      </form>
                    ) : null}
                    {comment.status === 'hidden' ? (
                      <form action={moderateCommentAction}>
                        <input type="hidden" name="commentId" value={comment.id} />
                        <input type="hidden" name="action" value="unhide" />
                        <button type="submit" className={primaryAction}>
                          Mostrar
                        </button>
                      </form>
                    ) : null}
                    {comment.status !== 'deleted' ? (
                      <form action={moderateCommentAction}>
                        <input type="hidden" name="commentId" value={comment.id} />
                        <input type="hidden" name="action" value="delete" />
                        <button type="submit" className={dangerAction}>
                          Eliminar
                        </button>
                      </form>
                    ) : null}
                  </div>
                </div>

                <p className="mt-3 max-w-3xl text-[14px] leading-relaxed break-words whitespace-pre-line text-ink-soft">
                  {comment.status === 'deleted'
                    ? 'Comentario eliminado.'
                    : comment.body}
                </p>
              </li>
            ))}
          </ul>
        )}

        {items.length === 100 ? (
          <p className="mt-6 text-[13px] text-muted">
            Se muestran los 100 comentarios más recientes de este estado.
          </p>
        ) : null}
      </Container>
    </main>
  );
}
